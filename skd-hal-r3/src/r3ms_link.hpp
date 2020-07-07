/**
 * @file     r3ms_link.hpp
 * @brief    Link layer
 * @details  .
 *  Copyright (c) 2019-2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "r3ms_commands.hpp"
#include "r3ms_common.h"

#include <chrono>
#include <thread>

//-------------------------------------------------------------------------------------------------
namespace R3ms
{
namespace Link
{
//-------------------------------------------------------------------------------------------------
class Base
{
public:
  Base() = default;
  virtual ~Base() = default;

private:
  __disallow_copy_and_move(Base);

protected:
  struct
  {
    int IsInitialized;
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
    return RunExternalParser(std::move(packet));
  }

  void BindExternalParser(const std::function<void(Packet&& dref)>& callback)
  {
    ExternalParserCallback = callback;
  }

protected:
  void RunExternalParser(Packet&& packet)
  {
    if (!IncomingPacketFilter(packet))
      return;

    if (ExternalParserCallback)
      ExternalParserCallback(std::move(packet));
  }

  virtual bool IncomingPacketFilter(const Packet& packet)
  {
  }

private:
  __disallow_copy_and_move(Reader);

private:
  std::function<void(Packet&& dref)> ExternalParserCallback = nullptr;
};

//-------------------------------------------------------------------------------------------------
class Writer : protected virtual Base
{
public:
  Writer() = default;
  virtual ~Writer() = default;

  void WriteData(Packet& ref)
  {
    WriteDataEx(ref);
  }

  void BindExternalWriter(const std::function<void(Packet& ref)>& callback)
  {
    ExternalWriterCallback = callback;
  }

protected:
  virtual void WriteDataEx(Packet& packet)
  {
    if (!ExternalWriterCallback)
      return;

    ExternalWriterCallback(packet);
  }

private:
  __disallow_copy_and_move(Writer);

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

  int Init()
  {
    R3ms::Packet command;

    command = R3ms::Commands::LocalDevice::EnableSeqNo();
    Writer::WriteData(command);

    std::this_thread::sleep_for(std::chrono::milliseconds(100));

    command = R3ms::Commands::LocalDevice::EnableExtendedByte();
    Writer::WriteData(command);

    std::this_thread::sleep_for(std::chrono::milliseconds(100));

    command = R3ms::Commands::LocalDevice::GetDeviceMode();
    CheckingSeqNo = command.CtrlPrms().SeqNo;
    Writer::WriteData(command);

    for (int time = 0, delta = 100; !State.IsInitialized && time < RootEntry::Instance()->Settings().MaxInitTimeMs;
         time += delta)
    {
      std::this_thread::sleep_for(std::chrono::milliseconds(delta));
    }

    if (!State.IsInitialized)
    {
      throw std::runtime_error("Device initialization is too long\n");
    }

    Message(ml::info, "Device initialization complete\n");

    return true;
  }

protected:
  virtual bool IncomingPacketFilter(const Packet& packet) override
  {
    if (State.IsInitialized)
      return true;

    if (packet.CtrlPrms().SeqNo == CheckingSeqNo)
    {
      State.IsInitialized = !packet.FUN().Error && (0 == packet[1]);
      return false;
    }

    return State.IsInitialized;
  }

private:
  __disallow_copy_and_move(Common);

  uint32_t CheckingSeqNo = 0;
};

//-------------------------------------------------------------------------------------------------
} // namespace Link
} // namespace R3ms

//-------------------------------------------------------------------------------------------------
