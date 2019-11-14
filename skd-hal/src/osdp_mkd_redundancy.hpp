/**
 * @file     osdp_mkd_redundancy.hpp
 * @brief    MKD redundancy layer
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "osdp_common.h"

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace MkdRedundancy
{
//-------------------------------------------------------------------------------------------------
class Base
{
public:
  Base() = default;
  virtual ~Base() = default;

protected:
  DeviceEnumerator DeviceEnum;
  LinkWatcher DevLinkWatcher;

  static const size_t MaxAddrValue = 0x7F;
  struct
  {
    uint32_t GetPollCtrValue;
    uint32_t CalcPollCtrValue;
    uint32_t PollingCounterVariativity;
    uint64_t LastGetCtrTime;
  } DevState[MaxAddrValue] = {};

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

    DevLinkWatcher.Check(packet, 1);

    auto& devState = DevState[packet.Header().ADDR];
    auto REPLY = packet.REPLY();
    auto DATA = packet.DATA();

    if (packet.CtrlPrms().In.RequestCode == static_cast<unsigned char>(CmdType::POLL) && devState.CalcPollCtrValue)
    {
      devState.CalcPollCtrValue++;
    }

    if (RepType::MFGREP == static_cast<RepType>(REPLY))
    {
      if ((DATA[0] == 0x40 && DATA[1] == 0xF4 && DATA[2] == 0x13) && //
          (DATA[3] == 0x03) &&                                       //
          (packet.SizeofDATA() == 12))                               //
      {
        uint32_t ctr1 = 0;
        uint32_t ctr2 = 0;
        memcpy(&ctr1, &DATA[4], 4);
        memcpy(&ctr2, &DATA[8], 4);

        devState.GetPollCtrValue = ctr1 + ctr2;
        if (devState.CalcPollCtrValue)
        {
          int32_t delta = devState.GetPollCtrValue - devState.CalcPollCtrValue;
          if (delta > 0)
          {
            if (!devState.PollingCounterVariativity)
            {
              Message(ml::info, "Device %d is polling from ANOTHER controller (clc = %d, get = %d)\n",
                      packet.Header().ADDR, devState.CalcPollCtrValue, devState.GetPollCtrValue);
            }
            devState.PollingCounterVariativity = delta;
          }
          else if (delta == 0)
          {
            if (devState.PollingCounterVariativity)
            {
              Message(ml::info, "Device %d is polling from THIS controller only (clc = %d, get = %d)\n",
                      packet.Header().ADDR, devState.CalcPollCtrValue, devState.GetPollCtrValue);
            }
            devState.PollingCounterVariativity = 0;
          }
        }
        devState.CalcPollCtrValue = devState.GetPollCtrValue;
        devState.LastGetCtrTime = GetTickCountMs();
      }
    }

    /* If this device is polling from another controller, then mark its as offline
     */
    if (devState.PollingCounterVariativity)
    {
      Packet empty;
      empty.Header() = packet.Header();
      return ExternalParserCallback(std::move(empty));
    }

    return ExternalParserCallback(std::move(packet));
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

    auto& devState = DevState[packet.Header().ADDR];

    if (DeviceEnum.GetDeviceConf(packet.Header().ADDR).Info.OuiCode == 0x40F413)
    {
      auto currTimeMs = GetTickCountMs();
      auto numberOfDevices = DeviceEnum.Size();
      auto oneDevicePollingInterval = RootEntry::Instance()->Settings().OsdpBusTimeoutMs;
      auto badDevicePollingInterval = RootEntry::Instance()->Settings().OsdpRwDelayTimeoutMs;
      auto switchTimeoutMs = 2 * (badDevicePollingInterval + (numberOfDevices - 1) * oneDevicePollingInterval);

      if (packet.CMND() == static_cast<unsigned char>(CmdType::POLL))
      {
        auto delay = currTimeMs - devState.LastGetCtrTime;
        if (devState.PollingCounterVariativity ||
            (PollReqWatcher.Check(packet.Header().ADDR, 3) && delay > switchTimeoutMs))
        {
          Packet newPacket;
          newPacket.Header() = packet.Header();
          newPacket += {static_cast<char>(CmdType::MFG)};
          newPacket += {static_cast<char>(0x40), static_cast<char>(0xF4), static_cast<char>(0x13)};
          newPacket += {0x03};
          // newPacket.print();

          devState.LastGetCtrTime = currTimeMs;
          return ExternalWriterCallback(newPacket);
        }
      }
      // packet.print();
    }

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
  PollWatcher PollReqWatcher;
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
} // namespace MkdRedundancy
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
