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
#include "runtime/task_config.h"

#include <hiredis/hiredis.h>
#include <jsoncpp/json/json.h>

#include <list>
#include <string>

#include <cstring>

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
    DeviceList.clear();
    {
      Device newDevice;
      newDevice.addr = 0;
      DeviceList.push_back(newDevice);
    }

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

  void Init()
  {
    DeviceList.clear();
    {
      Device newDevice;
      newDevice.addr = 0;
      DeviceList.push_back(newDevice);
    }

    redisContext* redis_context = nullptr;
    redisReply* redis_reply = nullptr;

    try
    {
      if (nullptr == (redis_context = redisConnectWithTimeout("127.0.0.1", 6379, {1, 0})))
        throw std::runtime_error(std::string("can't allocate redis context: ") + std::string(strerror(errno)));

      if (redis_context->err)
        throw std::runtime_error(std::string("redis connection error: ") + std::string(redis_context->errstr));

      redis_reply = reinterpret_cast<redisReply*>(redisCommand(redis_context, "SELECT 1"));
      {
        if (REDIS_REPLY_STATUS != redis_reply->type || 0 != memcmp(redis_reply->str, "OK", 2))
          throw std::runtime_error(std::string("SELECT reply error"));
      }
      freeReplyObject(redis_reply);

      redis_reply = reinterpret_cast<redisReply*>(redisCommand(redis_context, "KEYS *"));
      {
        if (REDIS_REPLY_ARRAY != redis_reply->type)
          throw std::runtime_error(std::string("KEYS reply error"));

        for (int i = 0; i < redis_reply->elements; i++)
        {
          const std::string element(redis_reply->element[i]->str, redis_reply->element[i]->len);
          const std::string prefix =
              std::string("device_search:" + RootEntry::Instance()->Settings().MachineId) + std::string(":");

          const size_t res = element.find(prefix);
          if (res != std::string::npos)
          {
            std::string id = element.substr(prefix.size()).c_str();

            int res = GetDeviceAddressByString(id);
            if (res < 0)
              continue;

            PDEBUG("divice id = %s\n", element.substr(prefix.size()).c_str());

            Device newDevice;
            newDevice.addr = res;
            newDevice.delay = 0;
            if (newDevice.addr >= 0 && newDevice.addr <= 0x7F)
              DeviceList.push_back(newDevice);
          }
        }
      }
      freeReplyObject(redis_reply);
    }
    catch (std::exception& e)
    {
      redisFree(redis_context);
    }

    redisFree(redis_context);
  }

  bool Empty() const
  {
    return DeviceList.empty();
  }

  const Device& GetCurrDevice() const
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
  int GetDeviceAddressByString(const std::string& addr)
  {
    try
    {
      const std::string prefix =
          std::string("/") + std::to_string(RootEntry::Instance()->Settings().ChannelId) + std::string("/");
      if (0 == addr.find(prefix))
      {
        return std::stoi(addr.substr(prefix.size()));
      }
    }
    catch (std::exception&)
    {
      ;
    }
    return -1;
  }

private:
  HwEnumerator(HwEnumerator&&) = delete;
  HwEnumerator(const HwEnumerator&) = delete;
  HwEnumerator& operator=(HwEnumerator&&) = delete;
  HwEnumerator& operator=(const HwEnumerator&) = delete;

private:
  std::list<Device> DeviceList;
};

//-------------------------------------------------------------------------------------------------
