/**
 * @file     main.cpp
 * @brief    The Hardware Abstraction Layer for the Access Control System
 * @details  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "vendors/biosmart.hpp"
#include "hw_enumerator.hpp"
#include "runtime/task_config.h"


#include <devicesdk.h>
#include <proxe_cdefs.h>

#include <ctime>

#include <array>
#include <fstream>
#include <iostream>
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

  Biosmart::_5M terminal("172.16.30.27", 20002, 32447);
  //Biosmart::_Quasar terminal("172.16.29.37", 20002, 600058);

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
