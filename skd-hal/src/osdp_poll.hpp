/**
 * @file     osdp_poll.hpp
 * @brief    OSDP devices poll layer
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "hw_enumerator.hpp"
#include "osdp_common.h"

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Poll
{
//-------------------------------------------------------------------------------------------------
class Base
{
public:
  Base()
  {
    DevicePollEnum.Init();
    if (DevicePollEnum.Empty())
    {
      Message(ml::error, "Not found any device in the configuration\n");
      exit(1);
    }
  };
  virtual ~Base() = default;

protected:
  DevicePollEnumerator DevicePollEnum;
  LinkWatcher DevLinkWatcher;

private:
  Base(Base&&) = delete;
  Base(const Base&) = delete;
  Base& operator=(Base&&) = delete;
  Base& operator=(const Base&) = delete;
};

//-------------------------------------------------------------------------------------------------
class Reader : protected virtual Base
{
public:
  Reader() = default;
  virtual ~Reader() = default;

  void ParseData(Packet&& packet)
  {
    if (!ExternalParserCallback)
      return;

    if (!packet.CtrlPrms().OutOfFlow)
    {
      // Programmable delay
      if (size_t delay = DevicePollEnum.GetCurrDevice().Delay)
      {
        std::this_thread::sleep_for(std::chrono::milliseconds(delay));
      }
    }

    DevLinkWatcher.Check(packet, 1);

    ExternalParserCallback(std::move(packet));
  }

  void BindExternalParser(const std::function<void(Packet&& dref)>& callback)
  {
    ExternalParserCallback = callback;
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

    /* Replace an empty packet by a POLL packet to the next OSDP device in the hardware configuration
     */
    if (!packet)
    {
      packet.Header().ADDR = GetNextPollAddr();
      packet.Header().CTRL.CRC = 1;
      packet += {static_cast<unsigned char>(Osdp::CmdType::POLL)};
    }

    ExternalWriterCallback(packet);
  }

  void BindExternalWriter(const std::function<void(Packet& ref)>& callback)
  {
    ExternalWriterCallback = callback;
  }

protected:
  int GetNextPollAddr()
  {
    for (int i = 0; i < DevicePollEnum.Size(); i++)
    {
      size_t addr = DevicePollEnum.GetNextPollDevice().Addr;

      if (FailedDevices.SkipCounter)
        FailedDevices.SkipCounter--;

      if (FailedDevices.LastAddr == addr)
      {
        FailedDevices.LastAddr = -1;
        FailedDevices.SkipCounter = 1;
      }

      if (DevLinkWatcher.IsFailState(addr))
      {
        if (!FailedDevices.SkipCounter)
        {
          FailedDevices.SkipCounter = DevicePollEnum.Size();
          FailedDevices.LastAddr = addr;
          return addr;
        }

        continue;
      }

      return addr;
    }

    return DevicePollEnum.GetNextPollDevice().Addr;
  }

private:
  Writer(Writer&&) = delete;
  Writer(const Writer&) = delete;
  Writer& operator=(Writer&&) = delete;
  Writer& operator=(const Writer&) = delete;

private:
  std::function<void(Packet& ref)> ExternalWriterCallback = nullptr;
  struct
  {
    int SkipCounter;
    int LastAddr;
  } FailedDevices = {};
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
} // namespace Poll
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
