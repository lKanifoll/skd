/**
 * @file     osdp_link_up_reconf.hpp
 * @brief    OSDP link-up configurator
 * @details  This file contains logic for upper-layers notification about 
 *  OSDP devices which were disconnected but are connected now
 *  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "mqtt_client.hpp"
#include "osdp_common.h"
#include "redis_client.hpp"
#include "runtime/locale.hpp"
#include "runtime/task_config.h"
#include "tasks/template.hpp"

#include <jsoncpp/json/json.h>

#include <algorithm>
#include <functional>
#include <list>
#include <map>
#include <set>
#include <string>
#include <thread>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Task
{
namespace LinkUpReconfiguration
{
//-------------------------------------------------------------------------------------------------
class Manager : public Template::Manager
{
public:
  struct State
  {
    int Progress = 0;
    int Address = 0;
  } Status;

  using ApUuid = std::string;
  using LinkUpConfig = std::map<uint8_t, std::set<ApUuid>>;

public:
  Manager()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback =
        std::bind(&Manager::MqttOnMessageCallback, this, std::placeholders::_1, std::placeholders::_2);
    Mqtt.OnConnectCallback = std::bind(&Manager::MqttOnConnectCallback, this);

    Init();
    StartBackgroundThread();
  };
  ~Manager() override
  {
    StopBackgroundThread();
    Mqtt.unsubscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback = 0;
    Mqtt.OnConnectCallback = 0;
  };

  LinkUpConfig MakeNewConfiguration(bool excpAllow = false)
  {
    LinkUpConfig newConfiguration;

    try
    {
      Redis::Client rcli;
      rcli.SELECT(1);

      const std::list<std::string> managedSubdevices = {"/reader", "/output"};

      // 1. Get a list of OSDP devices
      DeviceEnumerator DeviceEnum(true, false, true);
      DeviceEnum.ForEach([&](const DeviceEnumerator::Device& device) {
        for (const auto& s : device.Info.Subdevices)
        {
          for (const auto& x : managedSubdevices)
          {
            if (x == s.substr(0, x.size()))
            {
              const std::string apName = rcli.HGET("device_subdev:" + device.Info.Uuid + ":" + s, "access_point");
              if (!apName.empty())
              {
                Message(ml::debug, "add reconf rule: device = %d, apName = %s\n", device.Addr, apName.c_str());
                newConfiguration[device.Addr].insert(apName);
              }
            }
          }
        }
      });
    }
    catch (std::exception& e)
    {
      if (excpAllow)
        throw;
      Message(ml::warning, "Redis configuration error: %s\n", e.what());
    }

    return newConfiguration;
  }

  bool Init()
  {
    Message(ml::trace, "%s:\n", __FUNCTION__);

    if (IsActive())
      return false;

    ActiveFlag = true;

    Status.Progress = 1;
  }

  void Reset()
  {
    Message(ml::trace, "%s:\n", __FUNCTION__);
  }

  bool IsActive() override
  {
    return ActiveFlag;
  }

  const State& GetStatus() const
  {
    return Status;
  }

  void Run(uint8_t addr)
  {
    std::lock_guard<std::mutex> lk(TryConfDevices.M);
    TryConfDevices.Set.insert(addr);
  }

protected:
  virtual void BackgroundProcess() override
  {
    RootEntry::Instance()->SetThreadName("Hal:LnkUpReconf");
    std::this_thread::sleep_for(std::chrono::seconds(2));
    while (BackgroundProcessOn())
    {
      if (IsActive())
      {
        std::this_thread::sleep_for(std::chrono::seconds(1));

        if (UpdateConfiguration)
        {
          try
          {
            MainConfiguration = MakeNewConfiguration(true);
            UpdateConfiguration = false;
          }
          catch (std::exception& e)
          {
            Message(ml::warning, "Update configuration error: %s\n", e.what());
            std::this_thread::sleep_for(std::chrono::seconds(10));
          }
        }

        if (!TryConfDevices.Set.empty() && !MainConfiguration.empty())
        {
          auto gtc = Osdp::GetTickCountMs();

          std::set<std::string> accessPoints;
          {
            std::lock_guard<std::mutex> lk(TryConfDevices.M);
            std::list<int> devices;
            for (auto addr : TryConfDevices.Set)
            {
              if (MinConfigurationIntervalMs < gtc - TryConfDevices.Time[addr])
                devices.push_back(addr);
            }
            for (auto addr : devices)
            {
              accessPoints.insert(MainConfiguration[addr].begin(), MainConfiguration[addr].end());
              TryConfDevices.Set.erase(addr);
              TryConfDevices.Time[addr] = gtc;
            }
          }

          for (const auto& ap : accessPoints)
          {
            Json::Value reply;
            reply["uuid"] = ap;
            reply["source"] = "HAL";
            const std::string replyString = reply.toStyledString();
            if (replyString.size())
            {
              Message(ml::debug, "Send AP update request: %s\n", replyString.c_str());
              Mqtt.publish(nullptr, ApUpdateTopic.c_str(), replyString.size(), replyString.c_str(), 1 /*QoS*/);
            }
          }
        }
      }
      std::this_thread::sleep_for(std::chrono::milliseconds(100));
    }
  }

  void MqttOnMessageCallback(const std::string& topic, const Json::Value& message)
  {
    if (topic == CommandsTopic)
    {
      try
      {
        std::string type = message["type"].asString();
        if (type == "RELOAD HAL ACCESS POINTS LIST")
        {
          Message(ml::info, "RELOAD HAL ACCESS POINTS LIST\n");
          UpdateConfiguration = true;
        }
        else if (type == "RELOAD HAL DEVICE LIST")
        {
          Message(ml::info, "RELOAD HAL DEVICE LIST\n");
          UpdateConfiguration = true;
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
  bool ActiveFlag = false;

  Mqtt::Client Mqtt{"LinkUpReconf:" + Osdp::GetUuid(), true};
  std::string CommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/set";
  std::string ApUpdateTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/access_point_update";

  const uint64_t MinConfigurationIntervalMs = 10000;

  struct
  {
    std::set<int> Set;
    std::map<int, uint64_t> Time;
    std::mutex M;
  } TryConfDevices;

  LinkUpConfig MainConfiguration;
  bool UpdateConfiguration = true;
};

//-------------------------------------------------------------------------------------------------
} // namespace LinkUpReconfiguration
} // namespace Task
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
