/**
 * @file     main.cpp
 * @brief    The Hardware Abstraction Layer for the Access Control System
 * @details  Copyright (c) 2019-2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "hw_enumerator.hpp"
#include "runtime/task_config.h"

#include <devicesdk.h>
#include <proxe_cdefs.h>

#include <array>
#include <fstream>
#include <iostream>
#include <thread>
#include <type_traits>

class Biosmart
{
public:
  Biosmart()
  {
    Handle = dsdk_create();
  }

  ~Biosmart()
  {
    dsdk_release(Handle);
  }

private:
  DSDK_HANDLE Handle;
}

//-------------------------------------------------------------------------------------------------
int main(int argc, char** argv)
{
  std::string host = "172.16.30.26";
  uint16_t port = 20002;
  uint32_t serial = 32447;
  int type = DSDK_Type_Biosmart_5M;

  DSDK_HANDLE handle = dsdk_create();

  DSDK_HDEVICE hdev = dsdk_add_device(handle, type, serial);
  if (!hdev)
  {
    std::cerr << "Fail add device" << std::endl;
    return 1;
  }

  int result;

  std::cerr << "Fail connect to device" << handle << " " << hdev << " " << host.c_str() << " " << port << " " << 10
            << std::endl;
  result = dsdk_connect(handle, hdev, host.c_str(), port, 10);
  if (result != 0)
  {
    std::cerr << "Fail connect to device" << result << std::endl;
    dsdk_remove_device(handle, hdev);
    return 1;
  }

  std::cout << "Connect to " << host << ": success" << std::endl;

  if (type == DSDK_Type_Biosmart_UniPass2)
  {
    DSDK_HDEVICE newids[10];
    int count = 10;
    dsdk_search_child(handle, hdev, newids, &count);
  }

  if (1)
  {
    int res = dsdk_init_device(handle, hdev);
    if (res)
      std::cout << "dsdk_init_device error: " << res << std::endl;
  }

  uint8_t* user_buimetric_data = 0;
  size_t user_buimetric_data_size = 0;

  while (true)
  {
    uint16_t quality = 0;
    size_t size = 0;
    int res = dsdk_scan_biometric(handle, hdev, &quality, &user_buimetric_data, &size);
    if (!res)
    {
      std::cout << "quality: " << quality << ", size: " << size << std::endl << "data: ";
      for (int i = 0; i < size; i++)
      {
        printf("%02X", user_buimetric_data[i]);
      }
      printf("\n");
    }
    else
      std::cout << "error: " << res << std::endl;

    if (user_buimetric_data)
    {
      // dsdk_free_biometric(user_buimetric_data);
      user_buimetric_data_size = size;
      break;
    }
    std::this_thread::sleep_for(std::chrono::seconds(1));
  }

  if (1)
  {
    DSDK_USER_DATA user;
    user.uid = 1;
    user.card = 1;
    user.pin = 0;
    strcpy(user.name, "artem");
    strcpy(user.surname, "shumov");
    user.schedule = 0;
    user.template_count = 1;
    user.locked = 0;

    DSDK_USER_TEMPLATE template1;
    template1.size = user_buimetric_data_size;
    template1.data = user_buimetric_data;
    template1.finger_id = 0;

    char tmp[100] = {};
    char* tptr = ((char*)template1.data) + 20;
    memcpy(tmp, tptr, 100);
    // memset(tptr, 0, 100);
    ((int*)template1.data)[20] = 523515421;
    int res = dsdk_add_user(handle, hdev, &user, 1, &template1);
    memcpy(tptr, tmp, 100);
    if (res)
      std::cout << "dsdk_add_user error: " << res << std::endl;
  }

  if (1)
  {
    DSDK_USER_DATA user;
    user.uid = 2;
    user.card = 2;
    user.pin = 0;
    strcpy(user.name, "artem");
    strcpy(user.surname, "shumov");
    user.schedule = 0;
    user.template_count = 1;
    user.locked = 0;

    DSDK_USER_TEMPLATE template1;
    template1.size = user_buimetric_data_size;
    template1.data = user_buimetric_data;
    template1.finger_id = 0;

    int res = dsdk_add_user(handle, hdev, &user, 1, &template1);
    if (res)
      std::cout << "dsdk_add_user error: " << res << std::endl;
  }

  dsdk_free_biometric(user_buimetric_data);

  if (1)
  {
    DSDK_SYS_PARAMETER params[DSDK_MAX_PARAMETES_COUNT] = {};
    int count;
    int res = dsdk_get_system_parameters(handle, hdev, params, &count);

    if (res)
      std::cout << "dsdk_get_system_parameters error: " << res << std::endl;

    for (int i = 0; i < count; i++)
    {
      std::cout << "id = " << params[i].id << ", value = " << params[i].value << std::endl;
    }

    DSDK_SYS_PARAMETER ident_type = {PROXE_SYS_KEY_IDENT_MODE, PROXE_SYS_KEY_RDR_MINI_IDENT_TYPE_TEMPL_OR_CARD};

    res = dsdk_set_system_parameters(handle, hdev, &ident_type, 1);
    if (res)
      std::cout << "dsdk_set_system_parameters error: " << res << std::endl;
  }

  printf("Exit\n");

  exit(0);

  /* Start the program initialization
   */
  RootEntry::Instance()->ParseInputArgs(argc, argv);
  RootEntry::Instance()->CheckInputArgs();
  RootEntry::Instance()->PrintAboutInfo();
  RootEntry::Instance()->ApplyInputArgs();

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
