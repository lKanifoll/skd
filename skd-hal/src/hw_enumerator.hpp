/**
 * @file     hw_enumerator.hpp
 * @brief    ...
 * @details  ...
 *  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include <jsoncpp/json/json.h>

#include <list>

//-------------------------------------------------------------------------------------------------
#define PDEBUG // printf

//-------------------------------------------------------------------------------------------------
class HwEnumerator
{
public:
  struct Device
  {
    int addr = -1;
    int delay = 0;
  };

public:
  HwEnumerator() = default;
  virtual ~HwEnumerator() = default;

  void Init(const Json::Value& jsonDevList)
  {
    if (!jsonDevList.empty())
    {
      for (int idx = 0; !jsonDevList[idx].empty(); idx++)
      {
        try
        {
          Device newDevice;

          if (!jsonDevList[idx]["addr"].empty() && jsonDevList[idx]["addr"].isInt())
            newDevice.addr = jsonDevList[idx]["addr"].asInt();

          if (!jsonDevList[idx]["delay"].empty() && jsonDevList[idx]["delay"].isInt())
            newDevice.delay = jsonDevList[idx]["delay"].asInt();

          if (newDevice.addr >= 0 && newDevice.addr <= 0x7F)
            DeviceList.push_back(newDevice);
        }
        catch (std::exception& e)
        {
          fprintf(stderr, "Parse data error: %s\n", e.what());
        }
      }
    }
  }

  bool Empty()
  {
    return DeviceList.empty();
  }

  const Device& GetCurrDevice()
  {
    return DeviceList.back();
  };

  const Device& GetNextDevice()
  {
    DeviceList.push_back(DeviceList.front());
    DeviceList.pop_front();
    return DeviceList.back();
  };

protected:
  std::list<Device> DeviceList;

private:
  HwEnumerator(HwEnumerator&&) = delete;
  HwEnumerator(const HwEnumerator&) = delete;
  HwEnumerator& operator=(HwEnumerator&&) = delete;
  HwEnumerator& operator=(const HwEnumerator&) = delete;
};

//-------------------------------------------------------------------------------------------------
