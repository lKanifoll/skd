/**
 * @file     main.cpp
 * @brief    The Hardware Abstraction Layer for the Access Control System
 * @details  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "hw_enumerator.hpp"
#include "redis_client.hpp"
#include "runtime/task_config.h"
#include "vendors/biosmart.hpp"

#include <devicesdk.h>
#include <proxe_cdefs.h>

#include <ctime>

#include <algorithm>
#include <array>
#include <fstream>
#include <iostream>
#include <sstream>
#include <string>
#include <thread>
#include <type_traits>

//-------------------------------------------------------------------------------------------------
int main(int argc, char** argv)
{
  /* Start the program initialization
   */
  RootEntry::Instance()->ParseInputArgs(argc, argv);
  RootEntry::Instance()->CheckInputArgs();
  RootEntry::Instance()->PrintAboutInfo();
  RootEntry::Instance()->ApplyInputArgs();

  /* Waiting for redis load
   */
  while (true)
  {
    try
    {
      Redis::Client rcli;
      if (rcli.PING())
        break;
    }
    catch (std::exception&)
    {
    }
    std::this_thread::sleep_for(std::chrono::milliseconds(100));
  }

  Redis::Client rcl0, rcl1;
  rcl0.SELECT(0);
  rcl1.SELECT(1);

  using TerminalUUID = std::string;
  struct TerminalConfiguration
  {
    std::string uuid;
    std::string serial;
    std::string ip;
    std::string port = "20002";
    std::string model;

    std::string subdevice;
  };

  std::map<TerminalUUID, TerminalConfiguration> terminalConfiguration;
  std::list<std::unique_ptr<Biosmart::Terminal>> terminals;

  while (RootEntry::Instance()->TaskOn())
  {
    if (1)
    {
      std::map<TerminalUUID, TerminalConfiguration> newConfiguration;
      rcl0.LRANGE("biometry_all", 0, -1, [&](const std::string& biometryUuid) {
        TerminalConfiguration terminal;

        rcl0.HGETALL("biometry:" + biometryUuid, [&](const std::string& key, const std::string& val) {
          if (key == "uuid")
            terminal.uuid = val;
          if (key == "serial")
            terminal.serial = val;
          if (key == "ip")
            terminal.ip = val;
          if (key == "port")
            terminal.port = val;
          if (key == "model")
            terminal.model = val;
          if (key == "subdevice")
            terminal.subdevice = val;
          return false;
        });

        if (!terminal.uuid.empty())
        {
          std::string device = terminal.subdevice.substr(0, terminal.subdevice.find(":"));
          std::string controller = rcl1.HGET("device:" + device, "controller");

          if (controller != RootEntry::Instance()->Settings().MachineId)
          {
            return false;
          }

          newConfiguration[terminal.uuid] = terminal;
        }
        else
        {
          Message(ml::error, "Bad UUID\n");
        }

        return false;
      });

      int numberOfChanges = terminals.size();

      /* 1. Check for deleted terminals and free conforming handlers
       */
      terminals.remove_if([&](auto& e) {
        return !newConfiguration.count(e->Uuid);
        ;
      });

      /* 2. Check for modified terminal settings and free conforming handlers
       */
      terminals.remove_if([&](auto& e) {
        if (!terminalConfiguration.count(e->Uuid))
          return false;
        if (!newConfiguration.count(e->Uuid))
          return false;

        if (newConfiguration[e->Uuid].serial != terminalConfiguration[e->Uuid].serial)
          return true;
        if (newConfiguration[e->Uuid].port != terminalConfiguration[e->Uuid].port)
          return true;
        if (newConfiguration[e->Uuid].ip != terminalConfiguration[e->Uuid].ip)
          return true;
        if (newConfiguration[e->Uuid].model != terminalConfiguration[e->Uuid].model)
          return true;

        return false;
      });

      numberOfChanges -= terminals.size();

      /* 3. Check for unhandled terminals and create conforming handlers
       */
      auto localConfig = newConfiguration;
      for (const auto& x : terminals)
      {
        localConfig.erase(x->Uuid);
      }
      for (const auto& x : localConfig)
      {
        const auto& terminal = x.second;
        try
        {
          auto iPort = std::stoll(terminal.port);
          auto iSerial = std::stoll(terminal.serial);

          if (terminal.model == "BioSmart 5M")
            terminals.push_back(std::make_unique<Biosmart::_5M>(terminal.uuid, terminal.ip, iPort, iSerial));
          if (terminal.model == "BioSmart Quasar")
            terminals.push_back(std::make_unique<Biosmart::_Quasar>(terminal.uuid, terminal.ip, iPort, iSerial));
          if (terminal.model == "BioSmart 4")
            terminals.push_back(std::make_unique<Biosmart::_4>(terminal.uuid, terminal.ip, iPort, iSerial));
          if (terminal.model == "BioSmart WTC2")
            terminals.push_back(std::make_unique<Biosmart::_WTC2>(terminal.uuid, terminal.ip, iPort, iSerial));
          if (terminal.model == "BioSmart PV-WTC")
            terminals.push_back(std::make_unique<Biosmart::_PVWTC2>(terminal.uuid, terminal.ip, iPort, iSerial));

          numberOfChanges++;
        }
        catch (std::exception& e)
        {
          Message(ml::error, "Exception %s\n", e.what());
        }
      }

      terminalConfiguration = newConfiguration;
      if (numberOfChanges)
      {
        Message(ml::info, "terminals = %zu\n", terminals.size());
      }
    }

    auto delay = std::chrono::milliseconds(1000);
    std::this_thread::sleep_for(delay);
  }

  return 0;
}

//-------------------------------------------------------------------------------------------------
