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
    int RwDelayTimeoutMs = 200;

    struct
    {
      std::mutex M;
      std::condition_variable Cv;
      bool Complete = false;
    } RwSync;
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
        {
          std::lock_guard<std::mutex> lk(State.RwSync.M);
          State.RwSync.Complete = true;
        }
        State.RwSync.Cv.notify_all();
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
    SyncWrite(ref);
  }

  void BindExternalWriter(const std::function<void(const Packet& ref)>& callback)
  {
    ExternalWriterCallback = callback;
  }

protected:
  void SyncWrite(Packet& packet)
  {
    if (!ExternalWriterCallback)
      return;

    packet.Header().CTRL.SQN = State.Device[packet.Header().ADDR].SqnInc();
    State.LastWriteHeader = packet.Header();
    State.RwSync.Complete = false;

    ExternalWriterCallback(packet);
    WaitForSuccessWrite();
  }

  void WaitForSuccessWrite()
  {
    std::unique_lock<std::mutex> lk(State.RwSync.M);
    if (false == State.RwSync.Cv.wait_for(lk, std::chrono::milliseconds(State.RwDelayTimeoutMs), [&]() {
          return State.RwSync.Complete;
          ;
        }))
    {
      // std::cerr << "Thread " << idx << " finished waiting. i == " << i << '\n';
      PDEBUG("Send data timeout\n");
      WriteDataFailure();
    }
    else
    {
      PDEBUG("Send data complete\n");
    }
  }

  virtual void WriteDataFailure()
  {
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
  Common() = default;
  virtual ~Common() = default;

protected:
  virtual void WriteDataFailure() override
  {
    // RunExternalParser(Packet());
  }

private:
  Common(Common&&) = delete;
  Common(const Common&) = delete;
  Common& operator=(Common&&) = delete;
  Common& operator=(const Common&) = delete;

protected:
  int unused = 0;
};

//-------------------------------------------------------------------------------------------------
} // namespace Transport
namespace L3 = Transport;
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
