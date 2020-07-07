/**
 * @file     r3ms_transport.hpp
 * @brief    .
 * @details  .
 *  Copyright (c) 2020 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "r3ms_common.h"

#include <algorithm>
#include <array>
#include <chrono>
#include <condition_variable>
#include <functional>
#include <list>
#include <mutex>
#include <thread>

//-------------------------------------------------------------------------------------------------
namespace R3ms
{
namespace Transport
{
//-------------------------------------------------------------------------------------------------
class Base
{
public:
  Base() = default;
  virtual ~Base() = default;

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
    return ParseDataEx(std::move(packet));
  }

  void BindExternalParser(const std::function<void(Packet&& dref)>& callback)
  {
    ExternalParserCallback = callback;
  }

protected:
  void ParseDataEx(Packet&& packet)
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
  __disallow_copy_and_move(Common);
};
} // namespace NoSync

//-------------------------------------------------------------------------------------------------
namespace Sync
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
  virtual bool IncomingPacketFilter(const Packet& packet) override
  {
    if (!packet)
      return true;

    Message(ml::trace, "%s()\n", __func__);
    {
      std::lock_guard<std::mutex> lk(SyncData.SyncDataMutex);
      size_t address = packet.ADDR();

      if (address < SyncData.SavedRequests.size())
      {
        auto& list = SyncData.SavedRequests[address];
        auto& SeqNo = packet.CtrlPrms().SeqNo;

        auto itr = std::find_if(list.begin(), list.end(), [SeqNo](const decltype(list.front())& x) {
          return SeqNo == x.SeqNo;
          ;
        });

        if (itr != list.end())
        {
          list.erase(itr);
          Message(ml::trace, "Receive reply for the packer with SeqNo %d (addr = %d) in %llu ms\n", (*itr).SeqNo,
                  address, GetTickCountMs() - (*itr).TimestampMs);
        }
      }
      else
      {
        Message(ml::warning, "Invalid incoming packet address\n");
      }
    }

    return true;
  }

  virtual void WriteDataEx(Packet& packet) override
  {
    Message(ml::trace, "%s\n", __func__);
    {
      std::lock_guard<std::mutex> lk(SyncData.SyncDataMutex);
      size_t address = packet.ADDR();

      if (address < SyncData.SavedRequests.size())
        SyncData.SavedRequests[address].push_back({packet.CtrlPrms().SeqNo, GetTickCountMs()});
      else
        Message(ml::warning, "Invalid outgoing packet address\n");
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
    RootEntry::Instance()->SetThreadName("R3:Transp:Sync");
    while (BackgroundThreadRun)
    {
      std::this_thread::sleep_for(std::chrono::milliseconds(SyncData.IncomingExceptionDelayMs));

      auto CurrTimeMs = GetTickCountMs();
      auto RwDelayTimeoutMs = SyncData.RwDelayTimeoutMs;

      for (int address = 0; address < SyncData.SavedRequests.size(); address++)
      {
        auto& x = SyncData.SavedRequests[address];

        if (x.empty())
          continue;

        std::list<_SyncData::RequestInfo> freeElements;

        {
          std::lock_guard<std::mutex> lk(SyncData.SyncDataMutex);

          auto itr = find_if_not(x.begin(), x.end(), [CurrTimeMs, RwDelayTimeoutMs](const decltype(x.front())& e) {
            return CurrTimeMs > e.TimestampMs + RwDelayTimeoutMs;
            ;
          });

          if (itr != x.begin())
          {
            std::for_each(x.begin(), itr, [address](const decltype(x.front())& e) {
              Message(ml::error, "Timeout expired for the request %d to the device %d\n", e.SeqNo, address);
              ;
            });
            freeElements.splice(freeElements.begin(), x, x.begin(), itr);
          }
        }

        for (auto& e : freeElements)
        {
          Message(ml::info, "Timeout expired for the request %d to the device %d (freeElements.size = %d)\n", e.SeqNo,
                  address, freeElements.size());

          Packet empty = Commands::Device::Template(address);
          empty.CtrlPrms().SeqNo = e.SeqNo;
          WriteDataFailure(empty);
        }
      }
    }
  }

  void WriteDataFailure(Packet packet)
  {
    std::thread thread([&] {
      Packet p(packet);
      p.print();
      return Reader::ParseDataEx(std::move(p));
    });
    thread.detach();
  }

private:
  __disallow_copy_and_move(Common);

private:
  std::thread BackgroundThread;
  int BackgroundThreadRun = 0;

  static const int SizeofAddressMap = 256;

  struct _SyncData
  {
    std::mutex SyncDataMutex;

    const size_t& RwDelayTimeoutMs = RootEntry::Instance()->Settings().RwDelayTimeoutMs;
    const int IncomingExceptionDelayMs = RwDelayTimeoutMs / 10;

    // int OutputAddress;

    struct RequestInfo
    {
      size_t SeqNo;
      uint64_t TimestampMs;
    };

    std::array<std::list<RequestInfo>, SizeofAddressMap> SavedRequests;
  } SyncData;
};
} // namespace Sync

using Common = Sync::Common;

//-------------------------------------------------------------------------------------------------
} // namespace Transport
} // namespace R3ms

//-------------------------------------------------------------------------------------------------
