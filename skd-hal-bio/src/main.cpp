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

  std::list<std::unique_ptr<Biosmart::Terminal>> terminals;

  if (1)
  {
    Redis::Client rcli;
    rcli.SELECT(0);

    rcli.LRANGE("biometry_all", 0, -1, [&](const std::string& biometryUuid) {
      std::string uuid;
      std::string serial;
      std::string ip;
      std::string port = "20002";
      std::string model;

      rcli.HGETALL("biometry:" + biometryUuid, [&](const std::string& key, const std::string& val) {
        if (key == "uuid")
          uuid = val;
        if (key == "serial")
          serial = val;
        if (key == "ip")
          ip = val;
        if (key == "port")
          port = val;
        if (key == "model")
          model = val;
        return false;
      });

      try
      {
        auto iPort = std::stoll(port);
        auto iSerial = std::stoll(serial);

        if (uuid.empty())
          throw std::invalid_argument("Bad uuid");

        if (model == "BioSmart 5M")
          terminals.push_back(std::make_unique<Biosmart::_5M>(uuid, ip, iPort, iSerial));
        if (model == "BioSmart Quasar")
          terminals.push_back(std::make_unique<Biosmart::_Quasar>(uuid, ip, iPort, iSerial));
      }
      catch (std::exception& e)
      {
        Message(ml::error, "Exception %s\n", e.what());
      }

      return false;
    });
  }

  printf("terminals = %zu\n", terminals.size());

  // Biosmart::_Quasar terminal("172.16.29.37", 20002, 600058);

  while (RootEntry::Instance()->TaskOn())
  {
    auto delay = std::chrono::milliseconds(1000);
    std::this_thread::sleep_for(delay);
  }

  exit(0);

  /* Read the config file
   */
  std::ifstream ConfigFile(RootEntry::Instance()->Settings().MainConfigFile);
  Json::Reader jsonReader;
  Json::Value jsonConfig;
  jsonReader.parse(ConfigFile, jsonConfig);

  /* Select the used channel
   */
  const std::string channelName = "channel." + std::to_string(RootEntry::Instance()->Settings().ChannelId);
  Json::Value jsonChannelConfig = jsonConfig.get(channelName.c_str(), Json::Value());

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

  /* Local devices and zones database
   */
  DeviceEnumerator hwEnum;
  while (!hwEnum.IntegrationIsActive())
  {
    if (!RootEntry::Instance()->TaskOn())
      exit(0);

    Message(ml::debug, "BIO integration is not active\n");
    std::this_thread::sleep_for(std::chrono::seconds(1));
  }

  hwEnum.ForEach([&](const DeviceEnumerator::Device& device) {
    Message(ml::info, "device: %d\n", device.Addr);
    for (auto x : device.LocalSecZones)
    {
      Message(ml::info, "  zone: %d (%d)\n", x.first, x.second);
    }
  });

  /* Elementary software watchdog
   */
  int WatchDog = 0;

  /* Init serial port
   */
  Json::Value jsonUsbHidDeviceConfig = jsonChannelConfig.get("HidDevice", Json::Value());

  while (hwEnum.IntegrationIsActive())
  {
    if (!RootEntry::Instance()->TaskOn())
      break;

    auto delay = std::chrono::milliseconds(1000);
    std::this_thread::sleep_for(delay);

    if (++WatchDog > 20)
    {
      Message(ml::error, "Main cycle is not active too long\n");
      exit(1);
    }
  }

  return 0;
}

//-------------------------------------------------------------------------------------------------
