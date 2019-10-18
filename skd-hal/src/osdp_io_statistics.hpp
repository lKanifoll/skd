/**
 * @file     osdp_io_statistics.hpp.hpp
 * @brief    This layer ensures compilation of IO statistics.
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "mqtt_client.hpp"
#include "osdp_common.h"

#include <jsoncpp/json/json.h>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace IoStatistics
{
//-------------------------------------------------------------------------------------------------
class Base
{
public:
  Base()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback =
        std::bind(&Base::MqttOnMessageCallback, this, std::placeholders::_1, std::placeholders::_2);
    Mqtt.OnConnectCallback = std::bind(&Base::MqttOnConnectCallback, this);

    DeviceEnum.Init();
  };
  virtual ~Base()
  {
    Mqtt.unsubscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback = 0;
    Mqtt.OnConnectCallback = 0;
  };

protected:
#define SIZEOF_COUNTERS_ARRAY 256
  const size_t SizeofCountersArray = SIZEOF_COUNTERS_ARRAY;
  struct
  {
    long long int Tx;
    long long int Rx;
  } Counters[256];

  void IncTxCounter(size_t idx)
  {
    if (idx < SizeofCountersArray)
      Counters[idx].Tx++;
  }

  void IncRxCounter(size_t idx)
  {
    if (idx < SizeofCountersArray)
      Counters[idx].Rx++;
  }

  void ClearCounters()
  {
    for (auto& x : Counters)
    {
      x.Tx = x.Rx = 0;
    }
  }

  void PublishCounters()
  {
    Json::Value newEvent;
    newEvent["type"] = "HAL DEVICE STATISTICS";
    Json::Value JsonArray = Json::Value(Json::arrayValue);

    DeviceEnum.ForEach([&](const DeviceEnumerator::Device& device) {
      if (device.Addr > 0 && device.Addr < SizeofCountersArray)
      {
        Json::Value elem;
        elem["device_addr"] = MakeDeviceAddressString(device.Addr);
        elem["tx"] = Counters[device.Addr].Tx;
        elem["rx"] = Counters[device.Addr].Rx;
        JsonArray.append(elem);
      }
    });

    newEvent["devices"] = JsonArray;
    const std::string NewMqttEvent = newEvent.toStyledString();
    if (NewMqttEvent.size())
    {
      Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
      Mqtt.publish(nullptr, EventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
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
        if (type == "GET HAL DEVICE STATISTICS")
        {
          PublishCounters();
        }
        else if (type == "CLEAR HAL DEVICE STATISTICS")
        {
          ClearCounters();
          PublishCounters();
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
  Base(Base&&) = delete;
  Base(const Base&) = delete;
  Base& operator=(Base&&) = delete;
  Base& operator=(const Base&) = delete;

private:
  DeviceEnumerator DeviceEnum;
  Mqtt::Client Mqtt{Osdp::GetUuid(), true};
  std::string CommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/commands/hardware";
  std::string EventsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/events/hardware";
};

//-------------------------------------------------------------------------------------------------
class Reader : protected virtual Base
{
public:
  Reader() = default;
  virtual ~Reader() = default;

  void ParseData(Packet&& packet)
  {
    if (packet)
      IncRxCounter(packet.Header().ADDR);
    if (ExternalParserCallback)
      ExternalParserCallback(std::move(packet));
  }

  void BindExternalParser(const std::function<void(Packet&& dref)>& callback)
  {
    ExternalParserCallback = callback;
  }

private:
  Reader(Reader&&) = delete;
  Reader(const Reader&) = delete;
  Reader& operator=(Reader&&) = delete;
  Reader& operator=(const Reader&) = delete;

private:
  std::function<void(Packet&& dref)> ExternalParserCallback = nullptr;
};

//-------------------------------------------------------------------------------------------------
class Writer : protected virtual Base
{
public:
  Writer() = default;
  virtual ~Writer() = default;

  void WriteData(Packet& packet)
  {
    IncTxCounter(packet.Header().ADDR);
    if (ExternalWriterCallback)
      ExternalWriterCallback(packet);
  }

  void BindExternalWriter(const std::function<void(Packet& ref)>& callback)
  {
    ExternalWriterCallback = callback;
  }

private:
  Writer(Writer&&) = delete;
  Writer(const Writer&) = delete;
  Writer& operator=(Writer&&) = delete;
  Writer& operator=(const Writer&) = delete;

private:
  std::function<void(Packet& ref)> ExternalWriterCallback = nullptr;
};

//-------------------------------------------------------------------------------------------------
class Common
  : public Reader
  , public Writer
{
public:
  Common() = default;
  virtual ~Common() = default;

private:
  Common(Common&&) = delete;
  Common(const Common&) = delete;
  Common& operator=(Common&&) = delete;
  Common& operator=(const Common&) = delete;
};

//-------------------------------------------------------------------------------------------------
} // namespace IoStatistics
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
