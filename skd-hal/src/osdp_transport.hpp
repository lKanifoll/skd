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
#define PDEBUG // printf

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
        packet.CtrlPrms().OutOfFlow = true;
      }
    }
    else
    {
      packet.CtrlPrms().OutOfFlow = true;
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
    PDEBUG("IncomingReplyNotification()\n ");
    {
      std::lock_guard<std::mutex> lk(SyncData.CtrMutex);
      SyncData.RecvCounter++;
    }
  }

  virtual void WriteDataEx(Packet& packet) override
  {
    std::unique_lock<std::mutex> writeLock(SyncData.WriteMutex, std::defer_lock);
    if (packet.CtrlPrms().OutOfFlow)
    {
      Writer::WriteDataEx(packet);
      return;
    }

      writeLock.lock();
      {
        std::lock_guard<std::mutex> lk(SyncData.CtrMutex);
        SyncData.SendCounter++;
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
            PDEBUG("Send data timeout\n");
            WriteDataFailure();
          }
        }
      }
    }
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
    std::mutex WriteMutex;
    std::mutex CtrMutex;
    int SendCounter = 0;
    int RecvCounter = 0;

    int RwDelayTimeoutMs = 200;
    const int IncomingExceptionDelayMs = 50;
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
    PDEBUG("IncomingReplyNotification()\n ");
    {
      std::lock_guard<std::mutex> lk(SyncData.CondMutex);
      SyncData.WriteComplete = true;
    }
    SyncData.Cond.notify_one();
  }

  virtual void WriteDataEx(Packet& packet) override
  {
    std::unique_lock<std::mutex> writeLock(SyncData.WriteMutex, std::defer_lock);

    if (packet.CtrlPrms().OutOfFlow)
    {
      Writer::WriteDataEx(packet);
      return;
    }

      writeLock.lock();
      {
        std::lock_guard<std::mutex> lk(SyncData.CondMutex);
        SyncData.StartWrite = true;
        SyncData.WriteComplete = false;
      }
      SyncData.Cond.notify_one();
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
        std::lock_guard<std::mutex> lk(SyncData.CondMutex);
        if (startWrite = SyncData.StartWrite)
        {
          SyncData.StartWrite = false;
        }
      }

      if (startWrite)
      {
        std::unique_lock<std::mutex> lk(SyncData.CondMutex);
        if (false == SyncData.Cond.wait_for(
                         lk, std::chrono::milliseconds(SyncData.RwDelayTimeoutMs + SyncData.IncomingExceptionDelayMs),
                         [&] { return SyncData.WriteComplete; }))
        {
          PDEBUG("Send data timeout\n");
          WriteDataFailure();
        }
      }
    }
  }

  template <typename _Tboolexpression> void BackgroundSleep(_Tboolexpression exp)
  {
    std::unique_lock<std::mutex> lk(SyncData.CondMutex);
    SyncData.Cond.wait(lk, exp);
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
    std::mutex WriteMutex;
    std::mutex CondMutex;
    std::condition_variable Cond;
    bool WriteComplete = false;
    bool StartWrite = false;

    int RwDelayTimeoutMs = 200;
    const int IncomingExceptionDelayMs = 20;
  } SyncData;
};
} // namespace HardSync

using Common = HardSync::Common;

//-------------------------------------------------------------------------------------------------
} // namespace Transport
namespace L3 = Transport;
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
