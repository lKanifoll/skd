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
#include <functional>
#include <type_traits>

#include <cstddef>
#include <cstdint>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{

//-------------------------------------------------------------------------------------------------
uint8_t CalculatePacketChecksum(void* data, std::size_t size);
uint16_t CalculatePacketCrc16(void* data, std::size_t size);

int CheckPacketIntegrity(void* data, std::size_t size);

//-------------------------------------------------------------------------------------------------
namespace Type
{
struct Ctrl
{
  unsigned char SQN : 2;
  unsigned char CRC : 1;
  unsigned char SCB : 1;
};
static_assert(sizeof(Ctrl) == 1, "Invalid Block Size");
static_assert(std::is_trivially_copyable<Ctrl>::value, "Invalid object type");
} // namespace Type

//-------------------------------------------------------------------------------------------------
extern const uint8_t PacketMarker;
extern const size_t MaxPacketSize;

//-------------------------------------------------------------------------------------------------
struct PacketHead
{
  unsigned char SOM;
  unsigned char ADDR;
  unsigned short LEN;
  Type::Ctrl CTRL;
};

//-------------------------------------------------------------------------------------------------
template <typename _T_To, typename _T_Who> void BindInput(_T_To& _To, _T_Who& _Who)
{
  _To.BindExternalParser(std::bind(&_T_Who::ParseData, &_Who, std::placeholders::_1, std::placeholders::_2));
}

//-------------------------------------------------------------------------------------------------
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
