/**
 * @file     osdp_common.h
 * @brief    OSDP common types and functions
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "osdp_packet.hpp"

#include <functional>
#include <type_traits>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
//-------------------------------------------------------------------------------------------------
uint8_t CalculatePacketChecksum(const void* data, size_t size);
uint16_t CalculatePacketCrc16(const void* data, size_t size);

int CheckPacketIntegrity(const void* data, size_t size);
int IsValidPacketHeader(const void* data);

//-------------------------------------------------------------------------------------------------
constexpr uint8_t PacketMarker = 0x53;
constexpr size_t MinPacketSize = 7;
constexpr size_t MaxPacketSize = 1440;

//-------------------------------------------------------------------------------------------------
// clang-format off

template <typename _T_To, typename _T_Who>
inline auto BindInput(_T_To& _To, _T_Who& _Who) -> 
decltype(_To.BindExternalParser(std::function<void(const char*, size_t)>()), _Who.ParseData((const char*)0, size_t()), void())
{
  constexpr auto ParseFunc = static_cast<void (_T_Who::*)(const char*, size_t)>(&_T_Who::ParseData);
  _To.BindExternalParser(std::bind(ParseFunc, &_Who, std::placeholders::_1, std::placeholders::_2));
}

template <typename _T_To, typename _T_Who>
inline auto BindOutput(_T_To& _To, _T_Who& _Who) ->
decltype(_To.BindExternalWriter(std::function<void(const char*, size_t)>()), _Who.WriteData((const char*)0, size_t()), void())
{
  constexpr auto WriteFunc = static_cast<void (_T_Who::*)(const char*, size_t)>(&_T_Who::WriteData);
  _To.BindExternalWriter(std::bind(WriteFunc, &_Who, std::placeholders::_1, std::placeholders::_2));
}

template <typename _T_To, typename _T_Who>
inline auto BindInput(_T_To& _To, _T_Who& _Who) -> 
decltype(_To.BindExternalParser(std::function<void(Packet &&)>()), _Who.ParseData(Packet()), void())
{
  constexpr auto ParseFunc = static_cast<void (_T_Who::*)(Packet &&)>(&_T_Who::ParseData);
  _To.BindExternalParser(std::bind(ParseFunc, &_Who, std::placeholders::_1));
}

template <typename _T_To, typename _T_Who>
inline auto BindOutput(_T_To& _To, _T_Who& _Who) ->
decltype(_To.BindExternalWriter(std::function<void(const Packet&)>()), _Who.WriteData(Packet()), void())
{
  constexpr auto WriteFunc = static_cast<void (_T_Who::*)(const Packet &)>(&_T_Who::WriteData);
  _To.BindExternalWriter(std::bind(WriteFunc, &_Who, std::placeholders::_1));
}

// clang-format on
//-------------------------------------------------------------------------------------------------
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
