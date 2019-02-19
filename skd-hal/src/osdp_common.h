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
#include <cstddef>
#include <cstdint>
#include <type_traits>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
uint8_t CalculatePacketChecksum(void* data, size_t sizeofData);
uint16_t CalculatePacketCrc16(void* data, size_t sizeofData);

int CheckPacketIntegrity(void* data, size_t sizeofData);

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

struct PacketHead
{
  unsigned char SOM;
  unsigned char ADDR;
  unsigned short LEN;
  Type::Ctrl CTRL;
};

} // namespace Osdp

//-------------------------------------------------------------------------------------------------
