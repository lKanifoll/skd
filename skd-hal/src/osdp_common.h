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
#include <string>
#include <type_traits>

#include <cstdint>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
//-------------------------------------------------------------------------------------------------
uint8_t CalculatePacketChecksum(const void* data, size_t size);
uint16_t CalculatePacketCrc16(const void* data, size_t size);

int CheckPacketIntegrity(const void* data, size_t size);
bool IsValidPacketHeader(const void* data);
bool IsValidReply(const Packet& response, const Packet& request = Packet());

uint64_t GetTickCountMs();
uint64_t GetTimestampMs();
std::string GetUuid();

int GetDeviceAddressByString(const std::string& addr, std::string channel = "");
std::string MakeDeviceAddressString(int addr);

std::string NakCodeToString(int code);
std::string MakeDump(const std::string& str);

//-------------------------------------------------------------------------------------------------
constexpr uint8_t PacketMarker = 0x53;
constexpr size_t MinPacketSize = 7;
constexpr size_t MaxPacketSize = 1440;
constexpr uint8_t InternalProxyAddress = 0x7E;
constexpr size_t InternalProxyChangeBaudrateTimeoutMs = 100;

//-------------------------------------------------------------------------------------------------
/** @brief OSDP commands code numbers
 */
enum class CmdType : unsigned char
{
  POLL = 0x60,     /// @brief Poll
  ID = 0x61,       /// @brief ID Report Request
  CAP = 0x62,      /// @brief PD Capabilities Request
  DIAG = 0x63,     /// @brief Diagnostic Function Command
  LSTAT = 0x64,    /// @brief Local Status Report Request
  ISTAT = 0x65,    /// @brief Input Status Report Request
  OSTAT = 0x66,    /// @brief Output Status Report Request
  RSTAT = 0x67,    /// @brief Reader Status Report Request
  OUT = 0x68,      /// @brief Output Control Command
  LED = 0x69,      /// @brief Reader Led Control Command
  BUZ = 0x6A,      /// @brief Reader Buzzer Control Command
  TEXT = 0x6B,     /// @brief Text Output Command
  TDSET = 0x6D,    /// @brief Time and Date Command
  COMSET = 0x6E,   /// @brief PD Communication Configuration Command
  DATA = 0x6F,     /// @brief Data Transfer Command
  PROMPT = 0x71,   /// @brief Set Automatic Reader Prompt Strings
  BIOREAD = 0x73,  /// @brief Scan and Send Biometric Data
  BIOMATCH = 0x74, /// @brief Scan and Match Biometric Template
  KEYSET = 0x75,   /// @brief Encryption Key Set Command
  CHLNG = 0x76,    /// @brief Challenge and Secure Session Initialization Request
  SCRYPT = 0x77,   /// @brief Server Cryptogram
  ABORT = 0x7A,    /// @brief Stop Multi Part Message
  MAXREPLY = 0x7B, /// @brief Maximum Acceptable Reply Size
  MFG = 0x80,      /// @brief Manufacturer Specific Command

  // Unspecified commands
  KIRILLOV_APP_TO_BOOT = 0xEE,   /// @brief Unspecified command. Switch to the bootloader
  KIRILLOV_BOOT_VER = 0x01,      /// @brief Unspecified command. Get bootloader version
  KIRILLOV_BOOT_TO_APP = 0x02,   /// @brief Unspecified command. Switch to the application
  KIRILLOV_BOOT_RESET = 0x03,    /// @brief Unspecified command. Software reset
  KIRILLOV_SEC_RESET  = 0x04,     /// @brief Unspecified command. Secure session reset (internal cmd)
  KIRILLOV_BOOT_ERASE = 0x06,    /// @brief Unspecified command. Erase memory
  KIRILLOV_BOOT_FW_START = 0x09, /// @brief Unspecified command. Start update
  KIRILLOV_BOOT_FW_NEXT = 0x0A,  /// @brief Unspecified command. Continue update
};

//-------------------------------------------------------------------------------------------------
/** @brief OSDP replies code numbers
 */
enum class RepType : unsigned char
{
  ACK = 0x40,       /// @brief Command accepted, nothing else to report
  NAK = 0x41,       /// @brief Command not processed
  PDID = 0x45,      /// @brief PD ID Report
  PDCAP = 0x46,     /// @brief PD Capabilities Report
  LSTATR = 0x48,    /// @brief Local Status Report
  ISTATR = 0x49,    /// @brief Input Status Report
  OSTATR = 0x4A,    /// @brief Output Status Report
  RSTATR = 0x4B,    /// @brief Reader Status Report
  RAW = 0x50,       /// @brief Reader Data – Raw bit image of card data
  FMT = 0x51,       /// @brief Reader Data – Formatted character stream
  KEYPPAD = 0x53,   /// @brief Keypad Data
  COM = 0x54,       /// @brief PD Communications Configuration Report
  BIOREADR = 0x57,  /// @brief Biometric Data
  BIOMATCHR = 0x58, /// @brief Biometric Match Result
  CCRYPT = 0x76,    /// @brief Client's ID, Random Number, and Cryptogram
  RMAC_I = 0x78,    /// @brief Initial R-MAC
  BUSY = 0x79,      /// @brief PD is Busy reply
  MFGREP = 0x90,    /// @brief Manufacturer Specific Reply
  XRD = 0xB1,       /// @brief Application Specific Message

  // Unspecified replies
  KIRILLOV_BOOT_VER = 0x01, /// @brief Unspecified reply. Bootloader version
};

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
    size_t addr = packet.Header().ADDR;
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
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
#define __disallow_copy_and_move(TypeName)                                                                             \
  TypeName(TypeName&&) = delete;                                                                                       \
  TypeName(const TypeName&) = delete;                                                                                  \
  TypeName& operator=(TypeName&&) = delete;                                                                            \
  TypeName& operator=(const TypeName&) = delete;

//-------------------------------------------------------------------------------------------------
