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
  __disallow_copy_and_move(Base);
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

    return ExternalParserCallback(std::move(packet));
  }

  void BindExternalParser(const std::function<void(Packet&& dref)>& callback)
  {
    ExternalParserCallback = callback;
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
  __disallow_copy_and_move(Writer);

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
  __disallow_copy_and_move(Common);
};

//-------------------------------------------------------------------------------------------------
} // namespace Poll
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
