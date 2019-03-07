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
#define PDEBUG // printf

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
    CmdType LastSendCmdType;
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
  static int constexpr SizeofAddressMap = 256;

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
      PDEBUG("Eempty packet\n");
    }

    if (packet.CtrlPrms().OutOfFlow)
    {
      PDEBUG("Out-of-flow packet\n");
    }

    RunExternalParser(std::move(packet));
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
    {CmdType::POLL,     {RepType::ACK, RepType::NAK, RepType::LSTATR, RepType::ISTATR, RepType::OSTATR,
                         RepType::RSTATR, RepType::RAW, RepType::FMT, RepType::KEYPPAD, RepType::BIOREADR, RepType::BIOMATCHR}},
    {CmdType::ID,       {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::CAP,      {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::DIAG,     {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::LSTAT,    {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::ISTAT,    {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::OSTAT,    {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::RSTAT,    {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::OUT,      {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::LED,      {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::BUZ,      {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::TEXT,     {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::TDSET,    {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::COMSET,   {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::DATA,     {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::PROMPT,   {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::BIOREAD,  {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::BIOMATCH, {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::KEYSET,   {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::CHLNG,    {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::SCRYPT,   {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::ABORT,    {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::MAXREPLY, {RepType::ACK, RepType::NAK, RepType::BUSY}},
    {CmdType::MFG,      {RepType::ACK, RepType::NAK, RepType::BUSY}},
  };
  // clang-format on

  int CheckIfValidReplyCode(CmdType cCode, RepType rCode)
  {
    switch (cCode)
    {
    case CmdType::POLL:
      break;
    }
  }

private:
  Reader(Reader&&) = delete;
  Reader(const Reader&) = delete;
  Reader& operator=(Reader&&) = delete;
  Reader& operator=(const Reader&) = delete;

private:
  std::function<void(Packet&& dref)> ExternalParserCallback = nullptr;
};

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

    State.Device[packet.Header().ADDR].LastSendCmdType = static_cast<CmdType>(packet[0]);
    // PDEBUG("State.Device[packet.Header().ADDR].LastSendCmdType = %02X\n",
    // State.Device[packet.Header().ADDR].LastSendCmdType);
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
namespace L4 = Command;
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
