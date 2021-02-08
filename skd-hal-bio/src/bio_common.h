/**
 * @file     bio_common.h
 * @brief    Common types and functions
 * @details  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include <functional>
#include <string>
#include <type_traits>

#include <cstdint>

//-------------------------------------------------------------------------------------------------
namespace Bio
{
//-------------------------------------------------------------------------------------------------
uint64_t GetTickCountMs();
uint64_t GetTickCountUs();
uint64_t GetTimestampMs();
std::string GetUuid();

void PrintBufferedData(const char* data, size_t size, const char* prefix = "");

std::string decode64(const std::string &val);
std::string encode64(const std::string &val);

//-------------------------------------------------------------------------------------------------
inline std::string ToBigEndian(uint16_t value)
{
  std::string out(sizeof value, 0);
  out[0] = (value >> 8) & 0xFF;
  out[1] = (value >> 0) & 0xFF;
  return out;
}

inline std::string ToLittleEndian(uint16_t value)
{
  std::string out(sizeof value, 0);
  out[0] = (value >> 0) & 0xFF;
  out[1] = (value >> 8) & 0xFF;
  return out;
}

inline std::string ToBigEndian(uint32_t value)
{
  std::string out(sizeof value, 0);
  out[0] = (value >> 24) & 0xFF;
  out[1] = (value >> 16) & 0xFF;
  out[2] = (value >> 8) & 0xFF;
  out[3] = (value >> 0) & 0xFF;
  return out;
}

inline std::string ToLittleEndian(uint32_t value)
{
  std::string out(sizeof value, 0);
  out[0] = (value >> 0) & 0xFF;
  out[1] = (value >> 8) & 0xFF;
  out[2] = (value >> 16) & 0xFF;
  out[3] = (value >> 24) & 0xFF;
  return out;
}

inline uint16_t ReorderBytes(uint16_t value)
{
  uint16_t out = 0;
  out |= (value << 8) & 0xFF00;
  out |= (value >> 8) & 0x00FF;
  return out;
}

inline uint32_t ReorderBytes(uint32_t value)
{
  uint32_t out = 0;
  out |= (value << 24) & 0xFF000000;
  out |= (value << 8) & 0x00FF0000;
  out |= (value >> 8) & 0x0000FF00;
  out |= (value >> 24) & 0x000000FF;
  return out;
}

//-------------------------------------------------------------------------------------------------
/** @brief Watching POLL requests and allow replace their by other requests
 */
class PollWatcher
{
public:
  bool Check(int addr, int period)
  {
    if (addr < MaxAddrValue && ++DevState[addr].PollCtr > period)
    {
      DevState[addr].PollCtr = 0;
      return true;
    }
    return false;
  }

  void Reset(int addr)
  {
    DevState[addr].PollCtr = 0;
  }

private:
  static const size_t MaxAddrValue = 0x7F;
  struct
  {
    size_t PollCtr;
  } DevState[MaxAddrValue] = {};
};

//-------------------------------------------------------------------------------------------------
} // namespace Bio

//-------------------------------------------------------------------------------------------------
#define __disallow_copy_and_move(TypeName)                                                                             \
  TypeName(TypeName&&) = delete;                                                                                       \
  TypeName(const TypeName&) = delete;                                                                                  \
  TypeName& operator=(TypeName&&) = delete;                                                                            \
  TypeName& operator=(const TypeName&) = delete;

//-------------------------------------------------------------------------------------------------
