/**
 * @file     hw_enumerator.hpp
 * @brief    ...
 * @details  ...
 *  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "bio_common.h"
#include "mqtt_client.hpp"
#include "redis_client.hpp"
#include "runtime/task_config.h"

#include <jsoncpp/json/json.h>

#include <list>
#include <map>
#include <mutex>
#include <set>
#include <string>

#include <cstring>

//-------------------------------------------------------------------------------------------------
class DeviceEnumerator
{
  using DevAddrType = int;

public:
  struct Device
  {
    int Addr = -1;
    uint64_t Timepoint = 0;
    bool Init = false;
  };

public:
  DeviceEnumerator(bool initFromRedis = true, bool autoRefresh = true, bool excpAllow = false)
    : MqttRunLocalAsyncLoop{autoRefresh}
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback =
        std::bind(&DeviceEnumerator::MqttOnMessageCallback, this, std::placeholders::_1, std::placeholders::_2);
    Mqtt.OnConnectCallback = std::bind(&DeviceEnumerator::MqttOnConnectCallback, this);

    if (initFromRedis)
      Init(excpAllow);
  };
  virtual ~DeviceEnumerator()
  {
    Mqtt.unsubscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback = 0;
    Mqtt.OnConnectCallback = 0;
  };

  void Init(bool excpAllow = false)
  {
    InitSettings.TryMode = !TryInit(true, excpAllow);
    if (!InitSettings.TryMode)
    {
      InitListFlag = true;
    }
  }

  bool TryInit(bool firstTry = false, bool excpAllow = false)
  {
    if (!firstTry)
    {
      if (Bio::GetTickCountMs() - InitSettings.LastTryTime < InitSettings.TryIntervalMs)
      {
        return false;
      }
    }

    InitSettings.LastTryTime = Bio::GetTickCountMs();

    std::map<DevAddrType, Device> localDeviceMap;
    bool error = false;

    try
    {
      Redis::Client rcli;
      rcli.SELECT(1);

      IntagrationIsActiveFlag = "ACTIVE" == rcli.GET("r3_integration:state");

      if (!IntagrationIsActiveFlag)
        return true;

      auto r3Config = rcli.GET("r3_config:" + RootEntry::Instance()->Settings().MachineId);

      Json::Value jsonValue;
      Json::Reader jsonReader;
      jsonReader.parse(r3Config, jsonValue);
    }
    catch (std::exception& e)
    {
      if (excpAllow)
        throw;
      Message(ml::warning, "Redis configuration error: %s\n", e.what());
      error = true;

      std::lock_guard<std::mutex> lk(Devices.Mutex);
      localDeviceMap = Devices.Map; // Retain a previous configuration
    }

    std::list<Device> localDeviceList;
    for (auto& x : localDeviceMap)
      localDeviceList.push_back(x.second);

    {
      std::lock_guard<std::mutex> lk(Devices.Mutex);
      std::swap(localDeviceList, Devices.List);
      std::swap(localDeviceMap, Devices.Map);
    }

    return !error;
  }

  void ReTryInit()
  {
    if (InitSettings.TryMode)
    {
      InitSettings.TryMode = !TryInit();
      if (!InitSettings.TryMode)
      {
        Message(ml::warning, "Hw configuration reloaded successfully\n");
      }
    }
  }

  bool Empty()
  {
    ReTryInit();
    return Devices.List.empty();
  }

  int Size()
  {
    ReTryInit();
    return Devices.List.size();
  }

  bool CheckDevice(DevAddrType addr)
  {
    ReTryInit();
    std::lock_guard<std::mutex> lk(Devices.Mutex);
    return Devices.Map.end() != Devices.Map.find(addr);
  };

  template <typename __cb> void ForEach(__cb cb)
  {
    ReTryInit();
    std::lock_guard<std::mutex> lk(Devices.Mutex);
    for (const auto& x : Devices.List)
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
        if (type == "RELOAD HAL BIOMETRY LIST")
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

protected:
  bool InitListFlag = false;
  bool IntagrationIsActiveFlag = false;
  struct
  {
    std::list<Device> List;
    std::map<DevAddrType, Device> Map;
    std::mutex Mutex;
  } Devices;

private:
  DeviceEnumerator(DeviceEnumerator&&) = delete;
  DeviceEnumerator(const DeviceEnumerator&) = delete;
  DeviceEnumerator& operator=(DeviceEnumerator&&) = delete;
  DeviceEnumerator& operator=(const DeviceEnumerator&) = delete;

private:
  const bool MqttRunLocalAsyncLoop;
  Mqtt::Client Mqtt{"DevEnum:" + Bio::GetUuid(), MqttRunLocalAsyncLoop};
  std::string CommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/set";

  struct
  {
    const int TryIntervalMs = 10000;
    uint64_t LastTryTime = 0;
    bool TryMode = false;
  } InitSettings;
};

//-------------------------------------------------------------------------------------------------
