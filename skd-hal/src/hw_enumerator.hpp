/**
 * @file     hw_enumerator.hpp
 * @brief    ...
 * @details  ...
 *  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "mqtt_client.hpp"
#include "osdp_common.h"
#include "runtime/task_config.h"

#include <hiredis/hiredis.h>
#include <jsoncpp/json/json.h>

#include <list>
#include <mutex>
#include <string>

#include <cstring>

//-------------------------------------------------------------------------------------------------
#define PDEBUG // printf

//-------------------------------------------------------------------------------------------------
class DevicePollEnumerator
{
public:
  struct Device
  {
    int addr = -1;
    int delay = 0;
  };

public:
  DevicePollEnumerator()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback =
        std::bind(&DevicePollEnumerator::MqttOnMessageCallback, this, std::placeholders::_1, std::placeholders::_2);
    Mqtt.OnConnectCallback = std::bind(&DevicePollEnumerator::MqttOnConnectCallback, this);
  };
  virtual ~DevicePollEnumerator()
  {
    Mqtt.unsubscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback = 0;
    Mqtt.OnConnectCallback = 0;
  };

  void Init(const Json::Value& jsonDevList)
  {
    std::list<Device> localDeviceList;
    if (RootEntry::Instance()->Settings().PollZeroDevice)
    {
      Device newDevice;
      newDevice.addr = 0;
      localDeviceList.push_back(newDevice);
    }

    InitListFlag = true;

    if (!jsonDevList.empty())
    {
      for (int idx = 0; !jsonDevList[idx].empty(); idx++)
      {
        try
        {
          Device newDevice;

          if (!jsonDevList[idx]["addr"].empty() && jsonDevList[idx]["addr"].isInt())
            newDevice.addr = jsonDevList[idx]["addr"].asInt();

          if (!jsonDevList[idx]["delay"].empty() && jsonDevList[idx]["delay"].isInt())
            newDevice.delay = jsonDevList[idx]["delay"].asInt();

          if (newDevice.addr >= 0 && newDevice.addr <= 0x7F)
            localDeviceList.push_back(newDevice);
        }
        catch (std::exception& e)
        {
          fprintf(stderr, "Parse data error: %s\n", e.what());
        }
      }
    }

    std::lock_guard<std::mutex> lk(DeviceListMutex);
    std::swap(localDeviceList, DeviceList);
  }

  void Init()
  {
    std::list<Device> localDeviceList;
    if (RootEntry::Instance()->Settings().PollZeroDevice)
    {
      Device newDevice;
      newDevice.addr = 0;
      localDeviceList.push_back(newDevice);
    }

    InitListFlag = true;

    redisContext* redis_context = nullptr;
    redisReply* redis_reply = nullptr;

    try
    {
      if (nullptr == (redis_context = redisConnectWithTimeout("127.0.0.1", 6379, {1, 0})))
        throw std::runtime_error(std::string("can't allocate redis context: ") + std::string(strerror(errno)));

      if (redis_context->err)
        throw std::runtime_error(std::string("redis connection error: ") + std::string(redis_context->errstr));

      redis_reply = reinterpret_cast<redisReply*>(redisCommand(redis_context, "SELECT 1"));
      {
        if (REDIS_REPLY_STATUS != redis_reply->type || 0 != memcmp(redis_reply->str, "OK", 2))
          throw std::runtime_error(std::string("SELECT reply error"));
      }
      freeReplyObject(redis_reply);
      redis_reply = nullptr;

      redis_reply = reinterpret_cast<redisReply*>(redisCommand(redis_context, "KEYS *"));
      {
        if (REDIS_REPLY_ARRAY != redis_reply->type)
          throw std::runtime_error(std::string("KEYS reply error"));

        for (int i = 0; i < redis_reply->elements; i++)
        {
          const std::string element(redis_reply->element[i]->str, redis_reply->element[i]->len);
          const std::string prefix =
              std::string("device_search:" + RootEntry::Instance()->Settings().MachineId) + std::string(":");

          const size_t res = element.find(prefix);
          if (res != std::string::npos)
          {
            std::string id = element.substr(prefix.size()).c_str();

            int res = GetDeviceAddressByString(id);
            if (res < 0)
              continue;

            PDEBUG("divice id = %s\n", element.substr(prefix.size()).c_str());

            Device newDevice;
            newDevice.addr = res;
            newDevice.delay = 0;
            if (newDevice.addr >= 0 && newDevice.addr <= 0x7F)
              localDeviceList.push_back(newDevice);
          }
        }
      }
      freeReplyObject(redis_reply);
      redis_reply = nullptr;
    }
    catch (std::exception& e)
    {
      ;
    }

    if (redis_reply)
      freeReplyObject(redis_reply);

    if (redis_context)
      redisFree(redis_context);

    std::lock_guard<std::mutex> lk(DeviceListMutex);
    std::swap(localDeviceList, DeviceList);
  }

  bool Empty() const
  {
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    return DeviceList.empty();
  }

  const Device& GetCurrDevice() const
  {
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    return DeviceList.front();
  };

  const Device& GetNextDevice()
  {
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    DeviceList.push_back(DeviceList.front());
    DeviceList.pop_front();
    return DeviceList.front();
  };

  Osdp::Packet GetNextPollPacket()
  {
    if (InitListFlag)
      InitListFlag = false;
    else
      GetNextDevice();

    if (Empty())
      return Osdp::Packet();

    const Device& device = GetCurrDevice();

    Osdp::Packet packet;
    packet.Header().ADDR = device.addr;
    packet.Header().CTRL.CRC = 1;
    packet += {static_cast<unsigned char>(Osdp::CmdType::POLL)};

    return packet;
  };

protected:
  void MqttOnMessageCallback(const std::string& topic, const Json::Value& message)
  {
    PDEBUG(">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
    if (topic == CommandsTopic)
    {
      try
      {
        std::string type = message["type"].asString();
        if (type == "RELOAD HAL DEVICE LIST")
        {
          this->Init();
        }
      }
      catch (std::exception& e)
      {
        PDEBUG("Error: %s\n", e.what());
      }
    }
  }

  void MqttOnConnectCallback()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
  }

  int GetDeviceAddressByString(const std::string& addr)
  {
    try
    {
      const std::string prefix =
          std::string("/") + std::to_string(RootEntry::Instance()->Settings().ChannelId) + std::string("/");
      if (0 == addr.find(prefix))
      {
        return std::stoi(addr.substr(prefix.size()));
      }
    }
    catch (std::exception&)
    {
      ;
    }
    return -1;
  }

private:
  DevicePollEnumerator(DevicePollEnumerator&&) = delete;
  DevicePollEnumerator(const DevicePollEnumerator&) = delete;
  DevicePollEnumerator& operator=(DevicePollEnumerator&&) = delete;
  DevicePollEnumerator& operator=(const DevicePollEnumerator&) = delete;

private:
  std::list<Device> DeviceList;
  mutable std::mutex DeviceListMutex;

  bool InitListFlag = false;

  MqttClient Mqtt{Osdp::GetUuid(), true};

  std::string CommandsTopic = std::string("/") + RootEntry::Instance()->Settings().MachineId + "/config/set";
};

//-------------------------------------------------------------------------------------------------
class DeviceSearchEnumerator
{
public:
  struct Device
  {
    int addr = -1;
    int delay = 0;
  };

public:
  DeviceSearchEnumerator()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback =
        std::bind(&DeviceSearchEnumerator::MqttOnMessageCallback, this, std::placeholders::_1, std::placeholders::_2);
    Mqtt.OnConnectCallback = std::bind(&DeviceSearchEnumerator::MqttOnConnectCallback, this);
  };
  virtual ~DeviceSearchEnumerator()
  {
    Mqtt.unsubscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback = 0;
    Mqtt.OnConnectCallback = 0;
  };

  void Init(size_t startAddr = 0x01, size_t stopAddr = 0x7E)
  {
    std::list<Device> localDeviceList;

    InitListFlag = true;

    if (startAddr == 0x00)
      startAddr = 0x01;

    if (stopAddr > 0x7F)
      stopAddr = 0x7F;

    if (startAddr <= stopAddr)
    {
      for (size_t i = startAddr; i <= stopAddr; i++)
      {
        Device newDevice;
        newDevice.addr = i;
        newDevice.delay = 100;
        localDeviceList.push_back(newDevice);
      }
    }

    std::lock_guard<std::mutex> lk(DeviceListMutex);
    std::swap(localDeviceList, DeviceList);
  }

  void Release()
  {
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    DeviceList.clear();
  }

  inline bool Empty() const
  {
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    return DeviceList.empty();
  }

  const Device& GetCurrDevice() const
  {
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    return DeviceList.front();
  };

  const Device& GetNextDevice()
  {
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    DeviceList.pop_front();
    return DeviceList.front();
  };

  Osdp::Packet GetNextIdPacket()
  {
    if (InitListFlag)
      InitListFlag = false;
    else
      GetNextDevice();

    if (Empty())
      return Osdp::Packet();

    const Device& device = GetCurrDevice();

    Osdp::Packet packet;
    packet.Header().ADDR = device.addr;
    packet.Header().CTRL.CRC = 1;
    packet += {static_cast<unsigned char>(Osdp::CmdType::ID)};
    return packet;
  };

protected:
  void MqttOnMessageCallback(const std::string& topic, const Json::Value& message)
  {
    PDEBUG(">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
    if (topic == CommandsTopic)
    {
      try
      {
        std::string ifName = std::string("if") + std::to_string(RootEntry::Instance()->Settings().ChannelId);
        std::string type = message["type"].asString();

        auto SendStatus = [&]() {
          Json::Value newEvent;
          newEvent["type"] = "STATUS";

          if (Empty())
          {
            newEvent[ifName.c_str()]["status"] = "STOPPED";
          }
          else
          {
            newEvent[ifName.c_str()]["status"] = "STARTED";
            newEvent[ifName.c_str()]["start_addr"] = LastSearch.StartAddr;
            newEvent[ifName.c_str()]["stop_addr"] = LastSearch.StopAddr;
          }

          std::string NewMqttEvent = newEvent.toStyledString();
          if (NewMqttEvent.size())
          {
            PDEBUG("Send event: %s\n", NewMqttEvent.c_str());
            Mqtt.publish(nullptr, EventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 2 /*QoS*/);
          }
        };

        if (type == "STATUS")
        {
          SendStatus();
        }
        else if (type == "START")
        {
          if (!message[ifName.c_str()].empty())
          {
            LastSearch.StartAddr = message[ifName.c_str()]["start_addr"].asInt();
            LastSearch.StopAddr = message[ifName.c_str()]["stop_addr"].asInt();

            this->Init(LastSearch.StartAddr, LastSearch.StopAddr);
          }
          SendStatus();
        }
        else if (type == "STOP")
        {
          this->Release();
          SendStatus();
        }
        else
        {
          PDEBUG("Temporary unsupported command type [%s]\n", type.c_str());
        }
      }
      catch (std::exception& e)
      {
        PDEBUG("Error: %s\n", e.what());
      }
    }
  }

  void MqttOnConnectCallback()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
  }

private:
  DeviceSearchEnumerator(DeviceSearchEnumerator&&) = delete;
  DeviceSearchEnumerator(const DeviceSearchEnumerator&) = delete;
  DeviceSearchEnumerator& operator=(DeviceSearchEnumerator&&) = delete;
  DeviceSearchEnumerator& operator=(const DeviceSearchEnumerator&) = delete;

private:
  std::list<Device> DeviceList;
  mutable std::mutex DeviceListMutex;

  bool InitListFlag = false;

  MqttClient Mqtt{Osdp::GetUuid(), true};

  std::string EventsTopic = std::string("/") + RootEntry::Instance()->Settings().MachineId + "/device_search/events";
  std::string CommandsTopic =
      std::string("/") + RootEntry::Instance()->Settings().MachineId + "/device_search/commands";

  struct
  {
    int StartAddr;
    int StopAddr;
  } LastSearch = {};
};

//-------------------------------------------------------------------------------------------------
