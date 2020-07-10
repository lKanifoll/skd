/**
 * @file     r3ms_common.h
 * @brief    Common types and functions
 * @details  Copyright (c) 2019-2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "r3ms_packet.hpp"

#include <functional>
#include <string>
#include <type_traits>

#include <cstdint>

//-------------------------------------------------------------------------------------------------
namespace R3ms
{
//-------------------------------------------------------------------------------------------------
uint64_t GetTickCountMs();
uint64_t GetTickCountUs();
uint64_t GetTimestampMs();
std::string GetUuid();

void PrintBufferedData(const char* data, size_t size, const char* prefix = "");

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
/** @brief Watching replies and update link statuses
 */
class LinkWatcher
{
public:
  void Check(const Packet& packet, int errors = 1)
  {
    size_t addr = 0; // packet.Header().SRCA;
    if (addr >= MaxAddrValue)
      return;

    if (packet)
    {
      if (DevState[addr].RxErrCounter)
      {
        DevState[addr].RxErrCounter = 0;
        DevState[addr].FailState = false;
      }
    }
    else
    {
      if (!DevState[addr].FailState)
      {
        if (++DevState[addr].RxErrCounter > errors)
        {
          DevState[addr].FailState = true;
        }
      }
    }
  }

  bool IsFailState(int addr)
  {
    return DevState[addr].FailState;
  }

private:
  static const size_t MaxAddrValue = 0x7F;
  struct
  {
    size_t RxErrCounter;
    bool FailState;
  } DevState[MaxAddrValue] = {};
};

//-------------------------------------------------------------------------------------------------
// clang-format off

template <typename _T_To, typename _T_Who>
inline auto BindInput(_T_To& _To, _T_Who& _Who) -> 
decltype(
  _To.BindExternalParser(std::function<void(const char*, size_t)>()),
  static_cast<void (_T_Who::*)(const char*, size_t)>(&_T_Who::ParseData),
  void())
{
  auto ParseFunc = static_cast<void (_T_Who::*)(const char*, size_t)>(&_T_Who::ParseData);
  _To.BindExternalParser(std::bind(ParseFunc, &_Who, std::placeholders::_1, std::placeholders::_2));
}

template <typename _T_To, typename _T_Who>
inline auto BindInput(_T_To& _To, _T_Who& _Who) -> 
decltype(
  _To.BindExternalParser(std::function<void(Packet &&)>()),
  static_cast<void (_T_Who::*)(Packet &&)>(&_T_Who::ParseData),
  void())
{
  auto ParseFunc = static_cast<void (_T_Who::*)(Packet &&)>(&_T_Who::ParseData);
  _To.BindExternalParser(std::bind(ParseFunc, &_Who, std::placeholders::_1));
}

template <typename _T_To, typename _T_Who>
inline auto BindOutput(_T_To& _To, _T_Who& _Who) ->
decltype(
  _To.BindExternalWriter(std::function<void(const char*, size_t)>()),
  static_cast<void (_T_Who::*)(const char*, size_t)>(&_T_Who::WriteData),
  void())
{
  auto WriteFunc = static_cast<void (_T_Who::*)(const char*, size_t)>(&_T_Who::WriteData);
  _To.BindExternalWriter(std::bind(WriteFunc, &_Who, std::placeholders::_1, std::placeholders::_2));
}

template <typename _T_To, typename _T_Who>
inline auto BindOutput(_T_To& _To, _T_Who& _Who) ->
decltype(
  _To.BindExternalWriter(std::function<void(const Packet&)>()),
  static_cast<void (_T_Who::*)(const Packet &)>(&_T_Who::WriteData),
  void())
{
  auto WriteFunc = static_cast<void (_T_Who::*)(const Packet &)>(&_T_Who::WriteData);
  _To.BindExternalWriter(std::bind(WriteFunc, &_Who, std::placeholders::_1));
}

template <typename _T_To, typename _T_Who>
inline auto BindOutput(_T_To& _To, _T_Who& _Who) ->
decltype(
  _To.BindExternalWriter(std::function<void(Packet&)>()),
  static_cast<void (_T_Who::*)(Packet &)>(&_T_Who::WriteData),
  void())
{
  //std::is_same<void (_T_Who::*)(Packet&), decltype(&_T_Who::WriteData)>::value,
  auto WriteFunc = static_cast<void (_T_Who::*)(Packet &)>(&_T_Who::WriteData);
  _To.BindExternalWriter(std::bind(WriteFunc, &_Who, std::placeholders::_1));
}

// clang-format on
//-------------------------------------------------------------------------------------------------
} // namespace R3ms

//-------------------------------------------------------------------------------------------------
#define __disallow_copy_and_move(TypeName)                                                                             \
  TypeName(TypeName&&) = delete;                                                                                       \
  TypeName(const TypeName&) = delete;                                                                                  \
  TypeName& operator=(TypeName&&) = delete;                                                                            \
  TypeName& operator=(const TypeName&) = delete;

//-------------------------------------------------------------------------------------------------
