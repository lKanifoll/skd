/**
 * @file     hw_enumerator.hpp
 * @brief    ...
 * @details  ...
 *  Copyright (c) 2019-2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "mqtt_client.hpp"
#include "r3ms_common.h"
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
  using ZoneAddrType = int;

public:
  struct Device
  {
    int Addr = -1;
    uint64_t Timepoint = 0;
    bool Init = false;
    std::set<std::pair<ZoneAddrType, ZoneAddrType>> LocalSecZones;
  };

  struct SecZone
  {
    int Addr = -1;
    struct SecZoneStatus
    {
      ZoneAddrType LocalAddress = 0;
      uint32_t ZoneStatus = 0;
    };
    std::map<DevAddrType, SecZoneStatus> OnDevice;
  };

  template <typename T> class LockedReference
  {
  public:
    ~LockedReference()
    {
      try
      {
        Lock.unlock();
      }
      catch (std::exception& e)
      {
        // pass
      }
    }
    LockedReference(LockedReference&& dref)
    {
      std::swap(Base, dref.Base);
      std::swap(Lock, dref.Lock);
    }
    LockedReference& operator=(LockedReference&& dref)
    {
      if (this != &dref)
      {
        std::swap(Base, dref.Base);
        std::swap(Lock, dref.Lock);
      }
      return *this;
    }
    LockedReference(const LockedReference&) = delete;
    LockedReference& operator=(const LockedReference&) = delete;

    T* operator->()
    {
      return Base;
    }

  private:
    friend class DeviceEnumerator;
    LockedReference() = default;
    void LockRef(std::mutex& m)
    {
      Lock = std::unique_lock<std::mutex>(m);
    }
    void SetRef(T& _base)
    {
      Base = &_base;
    }

  private:
    T* Base = nullptr;
    std::unique_lock<std::mutex> Lock;
  };

  using LockedDeviceRef = LockedReference<Device>;
  using LockedSecZoneRef = LockedReference<SecZone>;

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
      if (R3ms::GetTickCountMs() - InitSettings.LastTryTime < InitSettings.TryIntervalMs)
      {
        return false;
      }
    }

    InitSettings.LastTryTime = R3ms::GetTickCountMs();

    std::map<DevAddrType, Device> localDeviceMap;
    std::map<ZoneAddrType, SecZone> localSecZoneMap;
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

      for (const auto& sec_zone : jsonValue["sec_zones"])
      {
        auto globalSecZoneAddr = sec_zone["address"].asInt();
        for (const auto& device : sec_zone["devices"])
        {
          auto deviceAddress = device["address"].asInt();
          auto localSecZoneAddr = device["zone"].asInt();

          localDeviceMap[deviceAddress].Addr = deviceAddress;
          localDeviceMap[deviceAddress].LocalSecZones.insert({localSecZoneAddr, globalSecZoneAddr});

          localSecZoneMap[globalSecZoneAddr].Addr = globalSecZoneAddr;
          localSecZoneMap[globalSecZoneAddr].OnDevice[deviceAddress].LocalAddress = localSecZoneAddr;
        }
      }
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

    std::list<SecZone> localSecZoneList;
    for (auto& x : localSecZoneMap)
      localSecZoneList.push_back(x.second);

    {
      std::lock_guard<std::mutex> lk(SecZones.Mutex);
      std::swap(localSecZoneList, SecZones.List);
      std::swap(localSecZoneMap, SecZones.Map);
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

  template <typename __cb> void ForEachSecZone(__cb cb)
  {
    ReTryInit();
    std::lock_guard<std::mutex> lk(SecZones.Mutex);
    for (const auto& x : SecZones.List)
    {
      cb(x);
    }
  }

  LockedDeviceRef GetLockedDeviceRef(DevAddrType addr)
  {
    ReTryInit();
    LockedDeviceRef out;
    out.LockRef(Devices.Mutex);
    auto res = Devices.Map.find(addr);
    if (Devices.Map.end() == res)
      throw std::logic_error("No device in device map");
    out.SetRef(res->second);
    return out;
  }

  LockedSecZoneRef GetLockedSecZoneRef(ZoneAddrType addr)
  {
    ReTryInit();
    LockedSecZoneRef out;
    out.LockRef(SecZones.Mutex);
    auto res = SecZones.Map.find(addr);
    if (SecZones.Map.end() == res)
      throw std::logic_error("No zone in zones map");
    out.SetRef(res->second);
    return out;
  }

  bool IntegrationIsActive() const
  {
    return IntagrationIsActiveFlag;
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
        if (type == "RELOAD R3 CONFIG")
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

  struct
  {
    std::list<SecZone> List;
    std::map<ZoneAddrType, SecZone> Map;
    std::mutex Mutex;
  } SecZones;

private:
  DeviceEnumerator(DeviceEnumerator&&) = delete;
  DeviceEnumerator(const DeviceEnumerator&) = delete;
  DeviceEnumerator& operator=(DeviceEnumerator&&) = delete;
  DeviceEnumerator& operator=(const DeviceEnumerator&) = delete;

private:
  const bool MqttRunLocalAsyncLoop;
  Mqtt::Client Mqtt{"DevEnum:" + R3ms::GetUuid(), MqttRunLocalAsyncLoop};
  std::string CommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/set";

  struct
  {
    const int TryIntervalMs = 10000;
    uint64_t LastTryTime = 0;
    bool TryMode = false;
  } InitSettings;
};

//-------------------------------------------------------------------------------------------------
