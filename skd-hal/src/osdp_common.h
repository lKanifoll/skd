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

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
//-------------------------------------------------------------------------------------------------
uint8_t CalculatePacketChecksum(const void* data, std::size_t size);
uint16_t CalculatePacketCrc16(const void* data, std::size_t size);

int CheckPacketIntegrity(const void* data, std::size_t size);
int IsValidPacketHeader(const void* data);

//-------------------------------------------------------------------------------------------------
constexpr uint8_t PacketMarker = 0x53;
constexpr size_t MinPacketSize = 7;
constexpr size_t MaxPacketSize = 1440;

//-------------------------------------------------------------------------------------------------
template <typename _T_To, typename _T_Who> inline void BindInput(_T_To& _To, _T_Who& _Who)
{
  _To.BindExternalParser(std::bind(&_T_Who::ParseData, &_Who, std::placeholders::_1, std::placeholders::_2));
}

template <typename _T_To, typename _T_Who> inline void BindOutput(_T_To& _To, _T_Who& _Who)
{
  _To.BindExternalWriter(std::bind(&_T_Who::WriteData, &_Who, std::placeholders::_1, std::placeholders::_2));
}

//-------------------------------------------------------------------------------------------------
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
