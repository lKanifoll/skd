/**
 * @file     osdp_command.hpp
 * @brief    OSDP command layer
 * @details  This layer ensures OSDP-command execution.
 *  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "osdp_common.h"

#include <functional>
#include <map>
#include <set>

#include <cstring>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Command
{
//-------------------------------------------------------------------------------------------------
class Base
{
public:
  struct DeviceState
  {
    uint8_t LastSendCmdType;
  };

public:
  Base() = default;
  virtual ~Base() = default;

private:
  Base(Base&&) = delete;
  Base(const Base&) = delete;
  Base& operator=(Base&&) = delete;
  Base& operator=(const Base&) = delete;

protected:
  static const int SizeofAddressMap = 256;

  struct
  {
    std::array<DeviceState, SizeofAddressMap> Device;
  } State = {};
};

//-------------------------------------------------------------------------------------------------
class Reader : protected virtual Base
{
public:
  Reader() = default;
  virtual ~Reader() = default;

  void ParseData(Packet&& packet)
  {
    if (!packet)
    {
      Message(ml::trace, "PD Reply timeout\n");
      packet.CtrlPrms().In.RequestCode = State.Device[packet.Header().ADDR].LastSendCmdType;
      return RunExternalParser(std::move(packet));
    }

    if (packet.CtrlPrms().OutOfFlow)
    {
      Message(ml::trace, "Out-of-flow packet\n");
      return RunExternalParser(std::move(packet));
    }

    auto ADDR = packet.Header().ADDR;
    auto CMND = State.Device[ADDR].LastSendCmdType;
    auto REPLY = packet.REPLY();

    if (0 != CheckIfValidReplyCode(static_cast<CmdType>(CMND), static_cast<RepType>(REPLY)))
    {
      if (Message(ml::warning, "Invalid reply code [%02X -> %02X]:\n", CMND, REPLY))
        packet.print();

      Packet empty;
      empty.Header().ADDR = packet.Header().ADDR;
      return RunExternalParser(std::move(empty));
    }
    else
    {
      packet.CtrlPrms().In.RequestCode = State.Device[ADDR].LastSendCmdType;
    }

    return RunExternalParser(std::move(packet));
  }

  void BindExternalParser(const std::function<void(Packet&& dref)>& callback)
  {
    ExternalParserCallback = callback;
  }

protected:
  void RunExternalParser(Packet&& packet)
  {
    if (ExternalParserCallback)
      ExternalParserCallback(std::move(packet));
  }

  // clang-format off
  const std::map<CmdType, std::set<RepType>> CmdReqAccordances = {
    {CmdType::POLL,     {RepType::NAK, RepType::BUSY, RepType::ACK, RepType::LSTATR, 
                         RepType::ISTATR, RepType::OSTATR, RepType::RSTATR, RepType::RAW, 
                         RepType::FMT, RepType::KEYPPAD, RepType::BIOREADR, RepType::BIOMATCHR}},
    {CmdType::ID,       {RepType::NAK, RepType::BUSY, RepType::PDID}},
    {CmdType::CAP,      {RepType::NAK, RepType::BUSY, RepType::PDCAP}},
    {CmdType::DIAG,     {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::LSTAT,    {RepType::NAK, RepType::BUSY, RepType::LSTATR}},
    {CmdType::ISTAT,    {RepType::NAK, RepType::BUSY, RepType::ISTATR}},
    {CmdType::OSTAT,    {RepType::NAK, RepType::BUSY, RepType::OSTATR}},
    {CmdType::RSTAT,    {RepType::NAK, RepType::BUSY, RepType::RSTATR}},
    {CmdType::OUT,      {RepType::NAK, RepType::BUSY, RepType::ACK, RepType::OSTATR}},
    {CmdType::LED,      {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::BUZ,      {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::TEXT,     {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::TDSET,    {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::COMSET,   {RepType::NAK, RepType::BUSY, RepType::COM}},
    {CmdType::DATA,     {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::PROMPT,   {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::BIOREAD,  {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::BIOMATCH, {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::KEYSET,   {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::CHLNG,    {RepType::NAK, RepType::BUSY, RepType::CCRYPT}},
    {CmdType::SCRYPT,   {RepType::NAK, RepType::BUSY, RepType::RMAC_I}},
    {CmdType::ABORT,    {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::MAXREPLY, {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::MFG,      {RepType::NAK, RepType::BUSY, RepType::ACK, RepType::MFGREP}},

    // Unspecified commands
    {CmdType::KIRILLOV_APP_TO_BOOT,  {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::KIRILLOV_BOOT_VER,     {RepType::NAK, RepType::BUSY, RepType::KIRILLOV_BOOT_VER}},
    {CmdType::KIRILLOV_BOOT_TO_APP,  {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::KIRILLOV_BOOT_RESET,   {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::KIRILLOV_BOOT_ERASE,   {RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::KIRILLOV_BOOT_FW_START,{RepType::NAK, RepType::BUSY, RepType::ACK}},
    {CmdType::KIRILLOV_BOOT_FW_NEXT, {RepType::NAK, RepType::BUSY, RepType::ACK}},
  };
  // clang-format on

  int CheckIfValidReplyCode(CmdType cCode, RepType rCode)
  {
    auto cRes = CmdReqAccordances.find(cCode);
    if (cRes != CmdReqAccordances.end())
    {
      auto& rList = (*cRes).second;
      auto rRes = rList.find(rCode);
      if (rRes != rList.end())
      {
        return 0;
      }
      Message(ml::warning, "The accordance is not found [%02X <-> %02X]\n", static_cast<int>(cCode),
              static_cast<int>(rCode));
    }
    else
    {
      Message(ml::error,
              "The accordance is not found [%02X <-> %02X] because output command's type is not registered\n",
              static_cast<int>(cCode), static_cast<int>(rCode));
      return 1;
    }
    return 1;
  }

private:
  Reader(Reader&&) = delete;
  Reader(const Reader&) = delete;
  Reader& operator=(Reader&&) = delete;
  Reader& operator=(const Reader&) = delete;

private:
  std::function<void(Packet&& dref)> ExternalParserCallback = nullptr;
}; // namespace Command

//-------------------------------------------------------------------------------------------------
class Writer : protected virtual Base
{
public:
  Writer() = default;
  virtual ~Writer() = default;

  void WriteData(Packet& packet)
  {
    if (!ExternalWriterCallback)
      return;

    if (packet.CtrlPrms().OutOfFlow)
    {
      ExternalWriterCallback(packet);
      return;
    }

    auto ADDR = packet.Header().ADDR;
    auto CMND = packet.CMND();

    State.Device[ADDR].LastSendCmdType = CMND;
    ExternalWriterCallback(packet);
  }

  void BindExternalWriter(const std::function<void(Packet& ref)>& callback)
  {
    ExternalWriterCallback = callback;
  }

private:
  Writer(Writer&&) = delete;
  Writer(const Writer&) = delete;
  Writer& operator=(Writer&&) = delete;
  Writer& operator=(const Writer&) = delete;

private:
  std::function<void(Packet& ref)> ExternalWriterCallback = nullptr;
};

//-------------------------------------------------------------------------------------------------
class Common
  : public Reader
  , public Writer
{
public:
  Common() = default;
  virtual ~Common() = default;

private:
  Common(Common&&) = delete;
  Common(const Common&) = delete;
  Common& operator=(Common&&) = delete;
  Common& operator=(const Common&) = delete;
};

//-------------------------------------------------------------------------------------------------
} // namespace Command
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
