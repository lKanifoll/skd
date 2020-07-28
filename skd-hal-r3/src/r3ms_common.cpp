/**
 * @file     r3ms_common.cpp
 * @brief    Common types and functions
 * @details  Copyright (c) 2019-2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "r3ms_common.h"
#include "runtime/task_config.h"

#include <chrono>
#include <fstream>

#include <cstdio>

//-------------------------------------------------------------------------------------------------
namespace R3ms
{
//-------------------------------------------------------------------------------------------------
uint64_t GetTickCountMs()
{
  using u64ms = std::chrono::duration<uint64_t, std::milli>;
  u64ms ms = std::chrono::duration_cast<u64ms>(std::chrono::steady_clock::now().time_since_epoch());
  return ms.count();
}

//-------------------------------------------------------------------------------------------------
uint64_t GetTickCountUs()
{
  using u64us = std::chrono::duration<uint64_t, std::micro>;
  u64us us = std::chrono::duration_cast<u64us>(std::chrono::steady_clock::now().time_since_epoch());
  return us.count();
}

//-------------------------------------------------------------------------------------------------
uint64_t GetTimestampMs()
{
  using u64ms = std::chrono::duration<uint64_t, std::milli>;
  u64ms ms = std::chrono::duration_cast<u64ms>(std::chrono::system_clock::now().time_since_epoch());
  return ms.count();
}

//-------------------------------------------------------------------------------------------------
std::string GetUuid()
{
  std::ifstream stream("/proc/sys/kernel/random/uuid", std::ios::in | std::ios::binary);
  std::string uuid;
  stream >> uuid;
  return uuid;
}

//-------------------------------------------------------------------------------------------------
void PrintBufferedData(const char* data, size_t size, const char* prefix)
{
  if (size && !(size == 1 && data[0] == 0xff))
  {
    Message(ml::debug, "%s", prefix);
    for (int i = 0; i < size; i++)
    {
      Message(ml::debug, mf::no_mark, "%02X ", static_cast<unsigned char>(data[i]));
    }
    Message(ml::debug, mf::no_mark, "  [%zu]\n", size);
  }
}

//-------------------------------------------------------------------------------------------------
} // namespace R3ms

//-------------------------------------------------------------------------------------------------
