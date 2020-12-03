/**
 * @file     mkd_offline_mode_ctrl.hpp
 * @brief    MKD offline mode configurator
 * @details  This file contains logic for calculating and 
 *  setting 'offline-mode' configurations for all MKDs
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
namespace MkdOfflineModeCtrl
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

  struct MkdRule
  {
    uint8_t Lock;
    uint8_t Sens;
    uint8_t Time;

    bool operator==(const MkdRule& rhs) const
    {
      return Lock == rhs.Lock && Sens == rhs.Sens && Time == rhs.Time;
    }
  };

  using MkdOfflineConfig = std::map<uint8_t, std::list<MkdRule>>;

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

  MkdOfflineConfig MakeNewConfiguration(bool excpAllow = false)
  {
    MkdOfflineConfig managedMkdRules;

    try
    {
      Redis::Client rcli;
      rcli.SELECT(0);

      // 1. Receive the list of access points
      std::list<std::map<std::string, std::string>> apConfig;
      rcli.LRANGE("access_points_all", 0, -1, [&](const std::string& id) {
        Message(ml::debug, "Access point id = %s\n", id.c_str());

        apConfig.push_back({});

        rcli.HGETALL("access_point:" + id, [&](const std::string& key, const std::string& val) {
          apConfig.back()[key] = val;
          return false;
        });
        return false;
      });

      // 2. Skip some AP types
      const std::set<std::string> discardApTypes = {"barrier"};
      apConfig.remove_if([&](std::map<std::string, std::string> conf) {
        return discardApTypes.end() != discardApTypes.find(conf["type"]);
      });

      // 3. Skip AP's with no offline exit
      apConfig.remove_if([&](std::map<std::string, std::string> conf) { return conf["offline_exit"] != "1"; });

      // 4. Get a list of managed MKD devices
      std::set<std::string> managedMkdDevices;
      std::map<std::string, int> managedMkdDevicesAddr;
      DeviceEnumerator DeviceEnum(true, false, true);
      DeviceEnum.ForEach([&](const DeviceEnumerator::Device& device) {
        if (device.Info.VendorName == "RUBEZH" && device.Info.ModelName == "STR1-AP")
        {
          managedMkdDevices.insert(device.Info.Uuid);
          managedMkdDevicesAddr[device.Info.Uuid] = device.Addr;
          managedMkdRules[device.Addr] = {};
        }
      });

      // 5. Build input-output devices associations
      for (auto& ap : apConfig)
      {
        Message(ml::debug, "AP type = %s\n", ap["type"].c_str());

        std::set<std::string> allowOutputTypes;
        std::set<std::string> allowInputTypes;

        if (ap["offline_exit_from_side_a"] == "1")
        {
          allowOutputTypes.insert("lock");
          allowOutputTypes.insert("side_a_lock");

          allowInputTypes.insert("reader");
          allowInputTypes.insert("side_a_reader");
          allowInputTypes.insert("side_a_remote_button");
          allowInputTypes.insert("remote_button");
        }
        else
        {
          allowOutputTypes.insert("lock");
          allowOutputTypes.insert("side_b_lock");

          allowInputTypes.insert("button");
          allowInputTypes.insert("side_b_reader");
          allowInputTypes.insert("side_b_remote_button");
        }

        std::map<std::string, std::set<std::string>> ioAssociations;
        std::string closeTimeout = "5";
        for (const auto& oconf : ap)
        {
          if ("close_timeout" == oconf.first)
            closeTimeout = oconf.second;

          if (allowOutputTypes.end() == allowOutputTypes.find(oconf.first))
            continue;

          auto odeviceId = oconf.second.substr(0, oconf.second.find(":"));
          if (odeviceId.empty())
            continue;

          if (managedMkdDevices.end() == managedMkdDevices.find(odeviceId))
            continue;

          for (const auto& iconf : ap)
          {
            if (allowInputTypes.end() == allowInputTypes.find(iconf.first))
              continue;

            auto ideviceId = iconf.second.substr(0, iconf.second.find(":"));
            if (ideviceId.empty())
              continue;

            if (odeviceId == ideviceId)
              ioAssociations[oconf.second].insert(iconf.second);
          }
        }

        if (ioAssociations.empty())
          continue;

        for (auto& i : ioAssociations)
        {
          auto deviceId = i.first.substr(0, i.first.find(":"));
          auto devAddr = managedMkdDevicesAddr[deviceId];

          auto GetSubdeviceIntAddress = [](const std::string& str) -> int {
            if (0 == str.compare(0, 6, "/input"))
              return std::stoi(str.substr(7));
            if (0 == str.compare(0, 7, "/output"))
              return std::stoi(str.substr(8));
            if (0 == str.compare(0, 7, "/reader"))
              return std::stoi(str.substr(8)) + 32;
            throw std::logic_error("Invalid subdevice type");
          };

          try
          {
            auto LockAddress = GetSubdeviceIntAddress(i.first.substr(i.first.find(":") + 1));

            for (auto& j : i.second)
            {
              auto SensAddress = GetSubdeviceIntAddress(j.substr(j.find(":") + 1));

              managedMkdRules[devAddr].push_back({static_cast<uint8_t>(LockAddress), static_cast<uint8_t>(SensAddress),
                                                  static_cast<uint8_t>(std::stoi(closeTimeout))});
            }
          }
          catch (std::exception& e)
          {
            Message(ml::warning, "exception: %s\n", e.what());
          }
        }
      }
    }
    catch (std::exception& e)
    {
      if (excpAllow)
        throw;
      Message(ml::warning, "Redis configuration error: %s\n", e.what());
    }

    return managedMkdRules;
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

  void SetMkdLinkStatus(uint8_t addr, bool status)
  {
    if (addr >= MkdStatus.MaxAddr)
      return;

    auto prevStatus = MkdStatus.Link[addr];
    MkdStatus.Link[addr] = status ? 1 : 0;

    if (status && !prevStatus)
    {
      std::lock_guard<std::mutex> lk(TryConfDevices.M);
      TryConfDevices.Set.insert(addr);
    }
  }

  bool GetMkdLinkStatus(uint8_t addr)
  {
    if (addr < MkdStatus.MaxAddr)
      return MkdStatus.Link[addr];

    return false;
  }

protected:
  virtual void BackgroundProcess() override
  {
    RootEntry::Instance()->SetThreadName("Hal:Mkd:OfflCtrl");
    std::this_thread::sleep_for(std::chrono::seconds(2));
    while (BackgroundProcessOn())
    {
      if (IsActive())
      {
        std::this_thread::sleep_for(std::chrono::seconds(1));

        MkdOfflineConfig currentConfiguration;

        if (UpdateConfiguration)
        {
          try
          {
            currentConfiguration = MakeNewConfiguration(true);
            auto gtc = Osdp::GetTickCountMs();

            UpdateConfiguration = false;

            for (const auto& lc : LastConfiguration)
            {
              auto addr = lc.first;
              const auto& lcRules = lc.second;

              auto itr = currentConfiguration.find(addr);
              if (itr != currentConfiguration.end())
              {
                const auto& rules = itr->second;
                if (rules.size() == lcRules.size() && std::equal(rules.begin(), rules.end(), lcRules.begin()))
                {
                  auto lcTime = LastConfigurationTime[addr];
                  size_t intervalMs = gtc - lcTime;
                  if (CacheConfigurationIntervalMs > intervalMs)
                  {
                    Message(ml::info, "Skip the equal settings for MKD %d (%zu s)\n", addr, intervalMs / 1000);
                    currentConfiguration.erase(addr);
                  }
                }
              }
            }
          }
          catch (std::exception& e)
          {
            Message(ml::warning, "Update configuration error: %s\n", e.what());
            std::this_thread::sleep_for(std::chrono::seconds(10));
          }
        }

        if (!TryConfDevices.Set.empty())
        {
          std::lock_guard<std::mutex> lk(TryConfDevices.M);
          for (auto addr : TryConfDevices.Set)
          {
            if (currentConfiguration.count(addr) == 0 && LastConfiguration.count(addr) > 0)
              currentConfiguration[addr] = LastConfiguration[addr];
          }
          TryConfDevices.Set.clear();
        }

        if (!currentConfiguration.empty())
        {
          for (const auto& c : currentConfiguration)
          {
            auto addr = c.first;
            LastConfiguration[addr] = c.second;
            LastConfigurationTime[addr] = 0;

            if (!GetMkdLinkStatus(addr))
              continue;

            if (CmdSetOfflineMode(addr, c.second))
            {
              Message(ml::info, "MKD %d: offline configuration success\n", addr);
              LastConfigurationTime[addr] = Osdp::GetTickCountMs();
            }
            else
            {
              Message(ml::info, "MKD %d: offline configuration failed\n", addr);
              if (GetMkdLinkStatus(addr))
              {
                std::lock_guard<std::mutex> lk(TryConfDevices.M);
                TryConfDevices.Set.insert(addr);
              }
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
  bool CmdSetOfflineMode(uint8_t addr, const std::list<MkdRule>& rules)
  {
    Packet packet;
    packet.Header().ADDR = addr;
    packet.Header().CTRL.CRC = 1;
    packet += {static_cast<char>(CmdType::MFG)};
    packet += {static_cast<char>(0x40), static_cast<char>(0xF4), static_cast<char>(0x13)};
    packet += {0x05};
    for (const auto& rule : rules)
    {
      packet += {static_cast<char>(rule.Sens), static_cast<char>(rule.Lock), static_cast<char>(rule.Time)};
    }
    packet.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    SendCommand(packet);
    return CheckValidAnswer(ReceiveAnswer(5000));
  }

  bool CheckValidAnswer(const Packet& packet)
  {
    return IsValidReply(packet) || /*MKD fw version is too old*/ RepType::NAK == static_cast<RepType>(packet.REPLY());
  }

private:
  bool ActiveFlag = false;

  Mqtt::Client Mqtt{"MkdOfflCtrl:" + Osdp::GetUuid(), true};
  std::string CommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/set";

  MkdOfflineConfig LastConfiguration;
  std::map<uint8_t, uint64_t> LastConfigurationTime;
  const uint64_t CacheConfigurationIntervalMs = 60000;

  struct
  {
    std::set<int> Set;
    std::mutex M;
  } TryConfDevices;

  bool UpdateConfiguration = true;

  struct
  {
    const int MaxAddr = 0x7F;
    bool Link[0x7F /*MaxAddr*/] = {};
  } MkdStatus;
};

//-------------------------------------------------------------------------------------------------
} // namespace MkdOfflineModeCtrl
} // namespace Task
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
