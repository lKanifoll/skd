/**
 * @file     bio_common.cpp
 * @brief    Common types and functions
 * @details  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "bio_common.h"
#include "runtime/task_config.h"

#include <boost/algorithm/string.hpp>
#include <boost/archive/iterators/base64_from_binary.hpp>
#include <boost/archive/iterators/binary_from_base64.hpp>
#include <boost/archive/iterators/transform_width.hpp>

#include <chrono>
#include <fstream>

#include <cstdio>

//-------------------------------------------------------------------------------------------------
namespace Bio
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
std::string decode64(const std::string& val)
{
  using namespace boost::archive::iterators;
  using It = transform_width<binary_from_base64<std::string::const_iterator>, 8, 6>;
  return boost::algorithm::trim_right_copy_if(std::string(It(std::begin(val)), It(std::end(val))),
                                              [](char c) { return c == '\0'; });
}

//-------------------------------------------------------------------------------------------------
std::string encode64(const std::string& val)
{
  using namespace boost::archive::iterators;
  using It = base64_from_binary<transform_width<std::string::const_iterator, 6, 8>>;
  auto tmp = std::string(It(std::begin(val)), It(std::end(val)));
  return tmp.append((3 - val.size() % 3) % 3, '=');
}

//-------------------------------------------------------------------------------------------------
} // namespace Bio

//-------------------------------------------------------------------------------------------------
