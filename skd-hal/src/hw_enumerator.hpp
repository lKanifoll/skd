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
#include <set>
#include <string>

#include <cstring>

//-------------------------------------------------------------------------------------------------
class DevicePollEnumerator
{
public:
  struct Device
  {
    int addr = -1;
    int delay = 0;

    struct
    {
      std::string Address;
      std::string Uuid;
      std::string HwUuid;
      std::set<std::string> Subdevices;
    } Info;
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
          Message(ml::error, "Parse data error: %s\n", e.what());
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

    redisContext* rContext = nullptr;
    redisReply* rReply = nullptr;

    try
    {
      if (!(rContext = redisConnectWithTimeout("127.0.0.1", 6379, {1, 0})))
        throw std::runtime_error("can't allocate redis context: " + std::string(strerror(errno)));

      if (rContext->err)
        throw std::runtime_error("redis connection error: " + std::string(rContext->errstr));

      if (!(rReply = reinterpret_cast<redisReply*>(redisCommand(rContext, "SELECT 1"))))
        throw std::runtime_error("can't execute redis command: " + std::string(strerror(errno)));

      if (REDIS_REPLY_STATUS != rReply->type || 0 != memcmp(rReply->str, "OK", 2))
        throw std::runtime_error("SELECT reply error");

      freeReplyObject(rReply);

      if (!(rReply = reinterpret_cast<redisReply*>(redisCommand(rContext, "KEYS device:*"))))
        throw std::runtime_error("can't execute redis command: " + std::string(strerror(errno)));

      if (REDIS_REPLY_ARRAY != rReply->type)
        throw std::runtime_error("KEYS reply error");

      for (int i = 0; i < rReply->elements; i++)
      {
        Device newDevice;
        std::string controllerID;
        const std::string element(rReply->element[i]->str, rReply->element[i]->len);

        {
          redisReply* rReply = nullptr;
          if (rReply = reinterpret_cast<redisReply*>(redisCommand(rContext, "HGETALL %s", element.c_str())))
          {
            if (REDIS_REPLY_ARRAY == rReply->type)
            {
              for (int i = 0; i < rReply->elements; i += 2)
              {
                const std::string key(rReply->element[i]->str, rReply->element[i]->len);
                const std::string val(rReply->element[i + 1]->str, rReply->element[i + 1]->len);

                if (key == "controller")
                {
                  controllerID = val;
                }
                else if (key == "uuid")
                {
                  newDevice.Info.Uuid = val;
                }
                else if (key == "address")
                {
                  newDevice.Info.Address = val;
                }
                else if (key == "hw_uuid")
                {
                  newDevice.Info.HwUuid = val;
                }
              }
            }
            freeReplyObject(rReply);
          }
        }

        if (controllerID != RootEntry::Instance()->Settings().MachineId)
          continue;

        if (newDevice.Info.Uuid.empty())
          continue;

        int res = Osdp::GetDeviceAddressByString(newDevice.Info.Address);
        if (res < 0)
          continue;

        newDevice.addr = res;
        newDevice.delay = 0;

        Message(ml::info, "Device id = %s\n", newDevice.Info.Address.c_str());

        {
          redisReply* rReply = nullptr;
          if (rReply = reinterpret_cast<redisReply*>(
                  redisCommand(rContext, "LRANGE device_subdevs_all:%s 0 -1", newDevice.Info.Uuid.c_str())))
          {
            if (REDIS_REPLY_ARRAY == rReply->type)
            {
              for (int i = 0; i < rReply->elements; i++)
              {
                const std::string id(rReply->element[i]->str, rReply->element[i]->len);
                Message(ml::info, "Subdevice id = %s\n", id.c_str());
                newDevice.Info.Subdevices.insert(id);
              }
            }
            freeReplyObject(rReply);
          }
        }

        if (newDevice.addr >= 0 && newDevice.addr <= 0x7F)
        {
          localDeviceList.push_back(newDevice);
        }
      }

      std::lock_guard<std::mutex> lk(DeviceListMutex);
      std::swap(localDeviceList, DeviceList);
    }
    catch (std::exception& e)
    {
      Message(ml::error, "Redis configuration error: %s\n", e.what());
    }

    if (rReply)
      freeReplyObject(rReply);

    if (rContext)
      redisFree(rContext);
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

  template <typename __cb> void ForEach(__cb cb)
  {
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    for (const auto& x : DeviceList)
    {
      cb(x);
    }
  }

protected:
  void MqttOnMessageCallback(const std::string& topic, const Json::Value& message)
  {
    Message(ml::trace, ">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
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
        Message(ml::error, "Error: %s\n", e.what());
      }
    }
  }

  void MqttOnConnectCallback()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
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

  std::string CommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/set";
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
    Message(ml::trace, ">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
    if (topic == CommandsTopic)
    {
      try
      {
        std::string ifName = "if" + std::to_string(RootEntry::Instance()->Settings().ChannelId);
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
            Message(ml::trace, "Send event: %s\n", NewMqttEvent.c_str());
            Mqtt.publish(nullptr, EventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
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
          Message(ml::debug, "Temporary unsupported command type [%s]\n", type.c_str());
        }
      }
      catch (std::exception& e)
      {
        Message(ml::error, "Error: %s\n", e.what());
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

  std::string EventsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/device_search/events";
  std::string CommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/device_search/commands";

  struct
  {
    int StartAddr;
    int StopAddr;
  } LastSearch = {};
};

//-------------------------------------------------------------------------------------------------
