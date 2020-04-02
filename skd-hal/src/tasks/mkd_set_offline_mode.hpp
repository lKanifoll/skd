/**
 * @file     mkd_set_offline_mode.hpp
 * @brief    .
 * @details  .
 *  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "osdp_common.h"
#include "redis_client.hpp"
#include "runtime/locale.hpp"
#include "runtime/task_config.h"
#include "tasks/template.hpp"

#include <fstream>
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
namespace MkdSetOfflineMode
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

public:
  Manager()
  {
    MakeNewConfiguration();
    StartBackgroundThread();
  };
  ~Manager() override
  {
    StopBackgroundThread();
  };

  int MakeNewConfiguration()
  {

    struct MkdRule
    {
      uint8_t Lock;
      uint8_t Sens;
      uint8_t Time;
    };

    std::map<uint8_t, std::list<MkdRule>> managedMkdRules;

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
      DeviceEnumerator DeviceEnum(true, false);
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

      for (auto& i : managedMkdRules)
      {
        Message(ml::debug, "MKD %d :", i.first);
        for (auto& j : i.second)
        {
          Message(ml::debug, mf::no_mark, " [%d][%d][%d]", j.Lock, j.Sens, j.Time);
        }
        Message(ml::debug, mf::no_mark, "\n");
      }
    }
    catch (std::exception& e)
    {
      Message(ml::error, "Redis configuration error: %s\n", e.what());
    }
  }

  bool Init(int addr)
  {
    Message(ml::trace, "%s:\n", __FUNCTION__);

    if (IsActive())
      return false;

    ActiveFlag = true;
    Address = addr;

    Status.Progress = 1;
    Status.Address = Address;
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

protected:
  virtual void BackgroundProcess() override
  {
    RootEntry::Instance()->SetThreadName("Hal:Mkd:OfflMode");
    while (BackgroundProcessOn())
    {
      if (IsActive())
      {
        /*auto f = [&]() {
          Status.Progress += 1;

          if (CmdSwitchToBootloader())
          {
            Message(ml::debug, "CmdSwitchToBootloader complete\n");
            std::this_thread::sleep_for(std::chrono::milliseconds(3000));
          }
          else
          {
            Message(ml::warning, "CmdSwitchToBootloader failed\n");
          }

          Message(ml::warning, "Firmware upgrade was completed\n");
        };

        f();*/

        ActiveFlag = false;
      }
      std::this_thread::sleep_for(std::chrono::milliseconds(100));
    }
  }

private:
  /*bool CmdSwitchToBootloader()
  {
    Packet packet;
    packet.Header().ADDR = Address;
    packet.Header().CTRL.CRC = 1;
    packet += {static_cast<char>(Osdp::CmdType::KIRILLOV_APP_TO_BOOT)};
    packet.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    SendCommand(packet);
    return CheckAck(ReceiveAnswer(5000));
  }

  bool CheckAck(const Packet& packet)
  {
    return IsValidAnswer(packet) ? RepType::ACK == static_cast<RepType>(packet.REPLY()) : false;
  }*/

private:
  bool ActiveFlag = false;
  int Address = -1;
};

//-------------------------------------------------------------------------------------------------
} // namespace MkdSetOfflineMode
} // namespace Task
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
