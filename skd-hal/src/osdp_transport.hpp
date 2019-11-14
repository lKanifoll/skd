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
      int res = SQN++;
      if (SQN > 3)
        SQN = 1;
      return res;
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
  static const int SizeofAddressMap = 256;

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
      Message(ml::debug, "Invalid most significant bit in an incoming packet address [%02X]\n", packet.Header().ADDR);
      packet.CtrlPrms().OutOfFlow = true;
      packet.CtrlPrms().In.FromConcurrentMaster = true;
      return RunExternalParser(std::move(packet));
    }

    packet.Header().ADDR &= ~0x80;

    if (packet.Header().ADDR == State.LastWriteHeader.ADDR)
    {
      if (packet.Header().CTRL.SQN == State.LastWriteHeader.CTRL.SQN)
      {
        State.LastWriteHeader = {};
        Message(ml::trace, "Last write packet reply is received\n");
        IncomingReplyNotification();
      }
      else
      {
        packet.CtrlPrms().OutOfFlow = true;
      }
    }
    else
    {
      packet.CtrlPrms().OutOfFlow = true;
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
    std::lock_guard<std::mutex> writeLock(WriteMutex);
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
    if (!packet.CtrlPrms().OutOfFlow)
    {
      State.LastWriteHeader = packet.Header();
    }

    ExternalWriterCallback(packet);
  }

private:
  Writer(Writer&&) = delete;
  Writer(const Writer&) = delete;
  Writer& operator=(Writer&&) = delete;
  Writer& operator=(const Writer&) = delete;

private:
  std::function<void(const Packet& ref)> ExternalWriterCallback = nullptr;
  std::mutex WriteMutex;
};

//-------------------------------------------------------------------------------------------------
namespace NoSync
{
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
} // namespace NoSync

//-------------------------------------------------------------------------------------------------
namespace LiteSync
{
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
    Message(ml::trace, "IncomingReplyNotification()\n");
    {
      std::lock_guard<std::mutex> lk(SyncData.CtrMutex);
      SyncData.RecvCounter++;
    }
  }

  virtual void WriteDataEx(Packet& packet) override
  {
    if (packet.CtrlPrms().OutOfFlow)
    {
      Writer::WriteDataEx(packet);
      return;
    }

    {
      std::lock_guard<std::mutex> lk(SyncData.CtrMutex);
      SyncData.SendCounter++;
      SyncData.OutputAddress = packet.Header().ADDR;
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
      BackgroundThread.join();
    }
  }

  void BackgroundProcess()
  {
    RootEntry::Instance()->SetThreadName("Hal:Transp:Sync");
    while (BackgroundThreadRun)
    {
      std::this_thread::sleep_for(std::chrono::milliseconds(SyncData.IncomingExceptionDelayMs));

      {
        int LastSendCounter = 0;
        int LastRecvCounter = 0;
        std::unique_lock<std::mutex> lk(SyncData.CtrMutex);

        if (SyncData.SendCounter == SyncData.RecvCounter)
        {
          continue;
        }
        else
        {
          LastSendCounter = SyncData.SendCounter;
          LastRecvCounter = SyncData.RecvCounter;
        }
        lk.unlock();

        std::this_thread::sleep_for(
            std::chrono::milliseconds(SyncData.RwDelayTimeoutMs + SyncData.IncomingExceptionDelayMs));

        lk.lock();
        if (SyncData.SendCounter != SyncData.RecvCounter)
        {
          if (SyncData.SendCounter == LastSendCounter)
          {
            SyncData.SendCounter = 0;
            SyncData.RecvCounter = 0;
            Message(ml::debug, "Send data timeout\n");
            WriteDataFailure();
          }
        }
      }
    }
  }

  void WriteDataFailure()
  {
    std::thread thread([&] {
      Packet empty;
      empty.Header().ADDR = SyncData.OutputAddress;
      return Reader::RunExternalParser(std::move(empty));
    });
    thread.detach();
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
    std::mutex CtrMutex;
    int SendCounter = 0;
    int RecvCounter = 0;

    const size_t& RwDelayTimeoutMs = RootEntry::Instance()->Settings().OsdpRwDelayTimeoutMs;
    const int IncomingExceptionDelayMs = RwDelayTimeoutMs / 10 + 1;

    int OutputAddress;
  } SyncData;
};
} // namespace LiteSync

//-------------------------------------------------------------------------------------------------
namespace HardSync
{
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
    Message(ml::trace, "IncomingReplyNotification()\n");
    {
      std::lock_guard<std::mutex> lk(SyncData.CondMutex);
      SyncData.WriteComplete = true;
    }
    SyncData.Cond.notify_one();
    ConditionalWait([&] { return !SyncData.StartWrite; });
  }

  virtual void WriteDataEx(Packet& packet) override
  {
    if (packet.CtrlPrms().OutOfFlow)
    {
      Writer::WriteDataEx(packet);
      return;
    }

    {
      std::lock_guard<std::mutex> lk(SyncData.CondMutex);
      SyncData.StartWrite = true;
      SyncData.WriteComplete = false;
      SyncData.OutputAddress = packet.Header().ADDR;
    }
    SyncData.Cond.notify_all();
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
    RootEntry::Instance()->SetThreadName("Hal:Transp:Sync");
    while (BackgroundThreadRun)
    {
      ConditionalWait([&] { return !BackgroundThreadRun || SyncData.StartWrite; });

      std::unique_lock<std::mutex> lk(SyncData.CondMutex);

      if (SyncData.StartWrite)
      {
        if (false == SyncData.Cond.wait_for(
                         lk, std::chrono::milliseconds(SyncData.RwDelayTimeoutMs + SyncData.IncomingExceptionDelayMs),
                         [&] { return SyncData.WriteComplete; }))
        {
          WriteDataFailure();
        }
        SyncData.StartWrite = false;
        SyncData.Cond.notify_all();
      }
    }
  }

  template <typename _Tboolexpression> void ConditionalWait(_Tboolexpression exp)
  {
    std::unique_lock<std::mutex> lk(SyncData.CondMutex);
    SyncData.Cond.wait(lk, exp);
  }

  void WriteDataFailure()
  {
    std::thread thread([&] {
      Packet empty;
      empty.Header().ADDR = SyncData.OutputAddress;
      return Reader::RunExternalParser(std::move(empty));
    });
    thread.detach();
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
    std::mutex CondMutex;
    std::condition_variable Cond;
    bool WriteComplete = false;
    bool StartWrite = false;

    const size_t& RwDelayTimeoutMs = RootEntry::Instance()->Settings().OsdpRwDelayTimeoutMs;
    const int IncomingExceptionDelayMs = RwDelayTimeoutMs / 10 + 1;

    int OutputAddress;
  } SyncData;
};
} // namespace HardSync

using Common = LiteSync::Common;

//-------------------------------------------------------------------------------------------------
} // namespace Transport
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
