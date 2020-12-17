/**
 * @file     r3ms_network.hpp
 * @brief    Network layer
 * @details  .
 *  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "mqtt_client.hpp"
#include "r3ms_commands.hpp"
#include "r3ms_common.h"
#include "redis_client.hpp"

#include <jsoncpp/json/json.h>

#include <chrono>
#include <thread>

//-------------------------------------------------------------------------------------------------
namespace R3ms
{
namespace Network
{
//-------------------------------------------------------------------------------------------------
class Base
{
public:
  Base() = default;
  virtual ~Base() = default;

private:
  __disallow_copy_and_move(Base);

protected:
  struct
  {
    int IsInitialized;
  } State = {};
};

//-------------------------------------------------------------------------------------------------
class Reader : protected virtual Base
{
public:
  Reader() = default;
  virtual ~Reader() = default;

  void ParseData(Packet&& packet)
  {
    return RunExternalParser(std::move(packet));
  }

  void BindExternalParser(const std::function<void(Packet&& dref)>& callback)
  {
    ExternalParserCallback = callback;
  }

protected:
  void RunExternalParser(Packet&& packet)
  {
    if (!IncomingPacketFilter(packet))
      return;

    if (ExternalParserCallback)
      ExternalParserCallback(std::move(packet));
  }

  virtual bool IncomingPacketFilter(const Packet& packet)
  {
  }

private:
  __disallow_copy_and_move(Reader);

private:
  std::function<void(Packet&& dref)> ExternalParserCallback = nullptr;
};

//-------------------------------------------------------------------------------------------------
class Writer : protected virtual Base
{
public:
  Writer() = default;
  virtual ~Writer() = default;

  void WriteData(Packet& ref)
  {
    WriteDataEx(ref);
  }

  void BindExternalWriter(const std::function<void(Packet& ref)>& callback)
  {
    ExternalWriterCallback = callback;
  }

protected:
  virtual void WriteDataEx(Packet& packet)
  {
    if (!ExternalWriterCallback)
      return;

    ExternalWriterCallback(packet);
  }

private:
  __disallow_copy_and_move(Writer);

private:
  std::function<void(Packet& ref)> ExternalWriterCallback = nullptr;
};

//-------------------------------------------------------------------------------------------------
class Common
  : public Reader
  , public Writer
{
public:
  Common()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback =
        std::bind(&Common::MqttOnMessageCallback, this, std::placeholders::_1, std::placeholders::_2);
    Mqtt.OnConnectCallback = std::bind(&Common::MqttOnConnectCallback, this);
  };
  virtual ~Common()
  {
    Mqtt.unsubscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback = 0;
    Mqtt.OnConnectCallback = 0;
  };

  int Init(bool hardReinit = false)
  {
    R3ms::Packet command;
    std::map<int, int> localDeviceList;
    size_t ms1Address = 0;
    size_t ms1Baudrate = 115200;

    try
    {
      Redis::Client rcli;
      rcli.SELECT(1);

      auto r3Config = rcli.GET("r3_config:" + RootEntry::Instance()->Settings().MachineId);

      Json::Value jsonValue;
      Json::Reader jsonReader;
      jsonReader.parse(r3Config, jsonValue);
      for (const auto& x : jsonValue["devices"])
      {
        auto addr = x["address"].asInt();
        auto type = x["deviceType"].asInt();
        localDeviceList[addr] = type;
      }

      rcli.HGETALL("r3_integration:" + RootEntry::Instance()->Settings().MachineId,
                   [&ms1Address, &ms1Baudrate](const std::string& key, const std::string& val) {
                     if ("ms1_address" == key)
                       ms1Address = std::stol(val);
                     if ("ms1_baud_rate" == key)
                       ms1Baudrate = std::stol(val);
                     return false;
                   });
    }
    catch (std::exception& e)
    {
      Message(ml::error, "Redis configuration error: %s\n", e.what());
    }

    if (hardReinit)
    {
      std::lock_guard<std::mutex> lk(DevConfig.M);
      if ((DevConfig.List == localDeviceList) && (DevConfig.ms1Address == ms1Address) &&
          (DevConfig.ms1Baudrate == ms1Baudrate))
      {
        Message(ml::info, "Network is already initialized. Skip this step\n");
        return true;
      }
      else
      {
        Message(ml::warning, "Network needs to be reinitialized. Exit with code 2\n");
        exit(2);
      }
    }

    command = R3ms::Commands::LocalDevice::SetConfiguration(ms1Address, ms1Baudrate, localDeviceList);
    CheckingSeqNo = command.CtrlPrms().SeqNo;
    Writer::WriteData(command);

    for (int time = 0, delta = 100; !State.IsInitialized && time < RootEntry::Instance()->Settings().MaxInitTimeMs;
         time += delta)
    {
      std::this_thread::sleep_for(std::chrono::milliseconds(delta));
    }

    if (!State.IsInitialized)
    {
      throw std::runtime_error("Network initialization is too long\n");
    }

    {
      std::lock_guard<std::mutex> lk(DevConfig.M);
      DevConfig.List = localDeviceList;
      DevConfig.ms1Address = ms1Address;
      DevConfig.ms1Baudrate = ms1Baudrate;
    }

    Message(ml::info, "Network initialization complete\n");
    return true;
  }

protected:
  virtual bool IncomingPacketFilter(const Packet& packet) override
  {
    if (State.IsInitialized)
      return true;

    if (packet.CtrlPrms().SeqNo == CheckingSeqNo)
    {
      State.IsInitialized = !packet.FUN().Error;
      return false;
    }

    return State.IsInitialized;
  }

  void MqttOnMessageCallback(const std::string& topic, const Json::Value& message)
  {
    Message(ml::trace, ">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
    if (topic == CommandsTopic)
    {
      try
      {
        std::string type = message["type"].asString();
        if (type == "RELOAD R3 CONFIG")
        {
          this->Init(true);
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
  __disallow_copy_and_move(Common);

  uint32_t CheckingSeqNo = 0;
  struct
  {
    std::map<int, int> List;
    size_t ms1Address;
    size_t ms1Baudrate;
    std::mutex M;
  } DevConfig = {};

  Mqtt::Client Mqtt{"NetComm:" + R3ms::GetUuid(), true};
  std::string CommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/set";
};

//-------------------------------------------------------------------------------------------------
} // namespace Network
} // namespace R3ms

//-------------------------------------------------------------------------------------------------
