/**
 * @file     wiegand.h
 * @brief    Wiegand-specific functions
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include <cstdint>
#include <string>

//-------------------------------------------------------------------------------------------------
/* @brief Wiegand-specific functions
 */
namespace Wiegand
{
//-------------------------------------------------------------------------------------------------
/* @brief 26 Bit Wiegand Card Format
 */
namespace _26bit
{
/* @brief 26 Bit Wiegand HID (H10301) Card Format
 */
inline namespace H10301
{
uint32_t GetFullCode(const uint8_t* data);
uint8_t GetFacilityCode(const uint8_t* data);
uint16_t GetCardholderId(const uint8_t* data);
} // namespace H10301
} // namespace _26bit

//-------------------------------------------------------------------------------------------------
/* @brief 33 Bit Wiegand Card Format
 */
namespace _33bit
{
/* @brief 33 Bit Wiegand HID (D10202) Card Format
 */
inline namespace D10202
{
uint32_t GetFullCode(const uint8_t* data);
uint8_t GetFacilityCode(const uint8_t* data);
uint32_t GetCardholderId(const uint8_t* data);
} // namespace D10202
} // namespace _33bit

//-------------------------------------------------------------------------------------------------
/* @brief 34 Bit Wiegand Card Format
 */
namespace _34bit
{
/* @brief 34 Bit Wiegand HID N1002 Card Format
 */
inline namespace N1002
{
uint32_t GetFullCode(const uint8_t* data);
uint16_t GetFacilityCode(const uint8_t* data);
uint16_t GetCardholderId(const uint8_t* data);
} // namespace N1002
} // namespace _34bit

//-------------------------------------------------------------------------------------------------
/* @brief 35 Bit Wiegand Card Format
 */
namespace _35bit
{
/* @brief 35 Bit Wiegand HID (H51644) Card Format
 */
inline namespace H51644
{
uint64_t GetFullCode(const uint8_t* data);
uint16_t GetFacilityCode(const uint8_t* data);
uint32_t GetCardholderId(const uint8_t* data);
} // namespace H51644
} // namespace _35bit

//-------------------------------------------------------------------------------------------------
/* @brief 36 Bit Wiegand Card Format
 */
namespace _36bit
{
/* @brief 36 Bit Wiegand HID (C10202) Card Format
 */
inline namespace C10202
{
uint64_t GetFullCode(const uint8_t* data);
uint16_t GetFacilityCode(const uint8_t* data);
uint32_t GetCardholderId(const uint8_t* data);
} // namespace C10202
} // namespace _36bit

//-------------------------------------------------------------------------------------------------
/* @brief 37 Bit Wiegand Card Format
 */
namespace _37bit
{
/* @brief 37 Bit Wiegand HID H10302 Card Format
 */
inline namespace H10302
{
uint64_t GetFullCode(const uint8_t* data);
uint64_t GetCardholderId(const uint8_t* data);
} // namespace H10302

/* @brief 37 Bit Wiegand HID H10304  Card Format
 */
namespace H10304
{
uint64_t GetFullCode(const uint8_t* data);
uint16_t GetFacilityCode(const uint8_t* data);
uint32_t GetCardholderId(const uint8_t* data);
} // namespace H10304
} // namespace _37bit

//-------------------------------------------------------------------------------------------------
/* @brief 44 Bit Wiegand Card Format
 */
namespace _44bit
{
/* @brief 44 Bit Wiegand Card Format 
 */
inline namespace PK2
{
uint64_t GetFullCode(const uint8_t* data);
} // namespace PK2
} // namespace _44bit

//-------------------------------------------------------------------------------------------------
/* @brief 48 Bit HID Wiegand Card Format
 */
namespace _48bit
{
/* @brief 48 Bit Wiegand Card Format. 2 leading bits, 1 trailing bit
 */
inline namespace corp1000
{
uint64_t GetFullCode(const uint8_t* data);
} // namespace corp1000
} // namespace _48bit

//-------------------------------------------------------------------------------------------------
/* @brief 56 Bit Wiegand Card Format
 */
namespace _56bit
{
/* @brief 56 Bit Wiegand Card Format (no shift/no parity)
 */
inline namespace PK2
{
uint64_t GetFullCode(const uint8_t* data);
} // namespace PK2
} // namespace _56bit

//-------------------------------------------------------------------------------------------------
/* @brief Any but multiple 8 bit Card Format
 */
namespace _x8bit
{
uint64_t GetFullCode(const uint8_t* data, int count);
} // namespace _x8bit

//-------------------------------------------------------------------------------------------------
/* @brief Raw Card Format
 */
namespace _raw
{
uint64_t GetFullCode(const uint8_t* data, int count);
} // namespace _raw

//-------------------------------------------------------------------------------------------------
/* @brief Raw Card Format to string
 */
namespace _to_string
{
std::string GetFullCode(const uint8_t* data, int count, const std::string& format = "dec");
std::string GetFullCodeWithoutBoundaryBits(const uint8_t* data, int count, const std::string& format = "dec");
} // namespace _to_string

} // namespace Wiegand

//-------------------------------------------------------------------------------------------------
