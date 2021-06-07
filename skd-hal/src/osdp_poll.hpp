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

#include <mutex>
#include <random>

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
  size_t GetRandomDelay()
  {
    int rand = Distribution(Generator);
    float sizeOfPollPacket = 9;
    float timeOfPollPacket = (1000.0 / (RootEntry::Instance()->UserData.CurrOsdpBusBaudrate / 10.0)) * sizeOfPollPacket;
    return 2 * (timeOfPollPacket * rand + 0.5);
  }

  size_t GetPollDelay()
  {
    return 2 * (RootEntry::Instance()->Settings().OsdpRwDelayTimeoutMs +
                RootEntry::Instance()->Settings().OsdpBusTimeoutMs + 1);
  }

  bool HalfDuplexArbitration()
  {
    return RootEntry::Instance()->Settings().HalfDuplexArbitration &&
           RootEntry::Instance()->UserData.HalfDuplexArbitration;
  }

protected:
  DevicePollEnumerator DevicePollEnum;
  LinkWatcher DevLinkWatcher;

  struct
  {
    std::mutex Mutex;
    bool Delay;
    bool InitialDelay;
    uint64_t Timestamp;
  } Arbitrator = {};

private:
  __disallow_copy_and_move(Base);

  std::mt19937 Generator;
  std::uniform_int_distribution<int> Distribution{0, 5};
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

    CalculateAbitration(packet);

    if (packet && !packet.CtrlPrms().OutOfFlow)
    {
      // Programmable delay (!!! potential logic error because input address can be not same as output one)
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

protected:
  void CalculateAbitration(const Packet& packet)
  {
    if (!HalfDuplexArbitration())
      return;

    if (!packet)
    {
      size_t timeShift = GetRandomDelay();
      Message(ml::debug, "No reply. Do a little random delay (%d ms)\n", timeShift);

      std::lock_guard<std::mutex> lk(Arbitrator.Mutex);
      auto currTime = GetTickCountMs();
      if (Arbitrator.Timestamp > currTime)
      {
        timeShift += Arbitrator.Timestamp - currTime;
      }
      Arbitrator.Timestamp = GetTickCountMs() + timeShift;
      Arbitrator.Delay = true;
    }

    if (packet.CtrlPrms().OutOfFlow)
    {
      size_t timeShift = GetPollDelay();
      Message(ml::debug, "Catch out-of-flow-packet. Do a poll delay (%d ms)\n", timeShift);

      std::lock_guard<std::mutex> lk(Arbitrator.Mutex);
      Arbitrator.Timestamp = GetTickCountMs() + timeShift;
      Arbitrator.Delay = true;
    }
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

      packet.CtrlPrms().Out.Force = Arbitrator.Delay;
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
    if (HalfDuplexArbitration() && !Arbitrator.InitialDelay)
    {
      Arbitrator.InitialDelay = true;
      Message(ml::error, "Force initial arbitration delay\n");
      std::lock_guard<std::mutex> lk(Arbitrator.Mutex);
      Arbitrator.Timestamp = GetTickCountMs() + GetPollDelay() + GetRandomDelay();
      Arbitrator.Delay = true;
    }

    if (Arbitrator.Delay)
    {
      std::lock_guard<std::mutex> lk(Arbitrator.Mutex);
      if (GetTickCountMs() > Arbitrator.Timestamp)
      {
        Arbitrator.Delay = false;
      }
      else
      {
        Message(ml::debug, "Force poll ZERO device\n");
        auto delay = RootEntry::Instance()->Settings().ZeroDevicePollInterval;
        std::this_thread::sleep_for(std::chrono::milliseconds(delay));
        return Osdp::InternalProxyAddress;
      }
    }

    if (RootEntry::Instance()->Settings().PollZeroDevice)
    {
      if (InitialInternalProxyPollingSequence > 0)
      {
        InitialInternalProxyPollingSequence--;
        Message(ml::debug, "Internal proxy polling sequence (%d)\n", InitialInternalProxyPollingSequence);
        return Osdp::InternalProxyAddress;
      }
    }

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

  /* This polling sequence needs for the internal proxy initialization
   */
  int InitialInternalProxyPollingSequence = 30;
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
