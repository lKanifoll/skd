/**
 * @file     osdp_transport.hpp
 * @brief    OSDP transport layer
 * @details  This layer ensures OSDP flow control.
 *  It increments SQN values in OSDP packets and
 *  checks if writed packets was completely delivered to the PD.
 *  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "osdp_common.h"

#include <array>
#include <chrono>
#include <condition_variable>
#include <functional>
#include <mutex>
#include <thread>

//-------------------------------------------------------------------------------------------------
#define PDEBUG printf

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Transport
{
//-------------------------------------------------------------------------------------------------
class Base
{
public:
  struct DeviceState
  {
    int SqnInc()
    {
      if (SQN >= 3)
        return SQN = 1;
      else
        return SQN++;
    }

    char SQN;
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
    PacketHeader LastWriteHeader;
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
    if (!(0x80 & packet.Header().ADDR))
    {
      PDEBUG("Invalid most significant bit in an incoming packet address [%02X]\n", packet.Header().ADDR);
      return;
    }

    const unsigned char addr = packet.Header().ADDR & ~0x80;

    if (addr == State.LastWriteHeader.ADDR)
    {
      if (packet.Header().CTRL.SQN == State.LastWriteHeader.CTRL.SQN)
      {
        State.LastWriteHeader = {};
        PDEBUG("Last write packet reply is received\n");
        IncomingReplyNotification();
      }
      else
      {
        packet.CtrlPrms().OutOfPoll = true;
      }
    }
    else
    {
      packet.CtrlPrms().OutOfPoll = true;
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

  virtual void IncomingReplyNotification()
  {
  }

private:
  Reader(Reader&&) = delete;
  Reader(const Reader&) = delete;
  Reader& operator=(Reader&&) = delete;
  Reader& operator=(const Reader&) = delete;

private:
  std::function<void(Packet&& dref)> ExternalParserCallback = nullptr;
}; // namespace Transport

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

  void BindExternalWriter(const std::function<void(const Packet& ref)>& callback)
  {
    ExternalWriterCallback = callback;
  }

protected:
  virtual void WriteDataEx(Packet& packet)
  {
    if (!ExternalWriterCallback)
      return;

    packet.Header().CTRL.SQN = State.Device[packet.Header().ADDR].SqnInc();
    State.LastWriteHeader = packet.Header();

    ExternalWriterCallback(packet);
  }

private:
  Writer(Writer&&) = delete;
  Writer(const Writer&) = delete;
  Writer& operator=(Writer&&) = delete;
  Writer& operator=(const Writer&) = delete;

private:
  std::function<void(const Packet& ref)> ExternalWriterCallback = nullptr;
};

//-------------------------------------------------------------------------------------------------
class Common
  : public Reader
  , public Writer
{
public:
  Common()
  {
    StartBackgroundThread();
  }

  virtual ~Common()
  {
    StopBackgroundThread();
  }

protected:
  virtual void IncomingReplyNotification() override
  {
    PDEBUG("IncomingReplyNotification()\n ");
    {
      std::lock_guard<std::mutex> lk(SyncData.Mut);
      SyncData.WriteComplete = true;
    }
    SyncData.Cond.notify_all();
  }

  virtual void WriteDataEx(Packet& packet) override
  {
    if (!packet.CtrlPrms().OutOfPoll)
    {
      {
        std::lock_guard<std::mutex> lk(SyncData.Mut);
        SyncData.StartWrite = true;
        SyncData.WriteComplete = false;
      }
      SyncData.Cond.notify_one();
    }

    Writer::WriteDataEx(packet);
  }

protected:
  void StartBackgroundThread()
  {
    StopBackgroundThread();

    BackgroundThreadRun = 1;
    BackgroundThread = std::thread(std::bind(&Common::BackgroundProcess, this));
  }

  void StopBackgroundThread()
  {
    if (BackgroundThread.joinable())
    {
      BackgroundThreadRun = 0;
      SyncData.Cond.notify_one();
      BackgroundThread.join();
    }
  }

  void BackgroundProcess()
  {
    while (BackgroundThreadRun)
    {
      BackgroundSleep([&] { return !BackgroundThreadRun || SyncData.StartWrite; });

      bool startWrite = false;

      {
        std::lock_guard<std::mutex> lk(SyncData.Mut);
        if (startWrite = SyncData.StartWrite)
        {
          SyncData.StartWrite = false;
        }
      }

      if (startWrite)
      {
        PDEBUG("SyncData.StartWrite OK\n");

        std::unique_lock<std::mutex> lk(SyncData.Mut);
        if (false == SyncData.Cond.wait_for(
                         lk, std::chrono::milliseconds(SyncData.RwDelayTimeoutMs + SyncData.IncomingExceptionDelayMs),
                         [&]() { return SyncData.WriteComplete; }))
        {
          PDEBUG("Send data timeout\n");
          WriteDataFailure();
        }
        else
        {
          PDEBUG("Send data complete\n");
        }
      }
    }
  }

  template <typename _Tboolexpression> void BackgroundSleep(_Tboolexpression exp)
  {
    PDEBUG("Background thread Suspend\n");
    std::unique_lock<std::mutex> lk(SyncData.Mut);
    SyncData.Cond.wait(lk, exp);
    PDEBUG("Background thread Resume\n");
  }

  void WriteDataFailure()
  {
    std::thread([&] { return Reader::RunExternalParser(Packet()); }).detach();
  }

private:
  Common(Common&&) = delete;
  Common(const Common&) = delete;
  Common& operator=(Common&&) = delete;
  Common& operator=(const Common&) = delete;

private:
  std::thread BackgroundThread;
  int BackgroundThreadRun = 0;

  struct
  {
    std::mutex Mut;
    std::condition_variable Cond;
    bool WriteComplete = false;
    bool StartWrite = false;

    int RwDelayTimeoutMs = 200;
    const int IncomingExceptionDelayMs = 20;
  } SyncData;
}; // namespace Transport

//-------------------------------------------------------------------------------------------------
} // namespace Transport
namespace L3 = Transport;
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
