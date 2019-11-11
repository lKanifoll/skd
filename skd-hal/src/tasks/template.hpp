/**
 * @file     template.hpp
 * @brief    .
 * @details  .
 *  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "osdp_common.h"
#include "runtime/task_config.h"

#include <condition_variable>
#include <mutex>
#include <thread>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Task
{
namespace Template
{
//-------------------------------------------------------------------------------------------------
class Manager
{
public:
  Manager() = default;
  virtual ~Manager() = default;

  bool Init()
  {
    return true;
  }

  void Reset()
  {
  }

  virtual Packet GetCommand()
  {
    return Packet();
  }

  virtual void PutAnswer(const Packet& packet)
  {
  }

  virtual bool IsActive()
  {
    return true;
  }

  operator bool()
  {
    return IsActive();
  }

public:
  bool __GetCommand(Packet& packet)
  {
    Message(ml::trace, "%s:\n", __FUNCTION__);
    if (IoData.Sended.ok)
    {
      IoData.Sended.ok = 0;
      packet = IoData.Sended.packet;
      return true;
    }
    return false;
  }

  void __PutAnswer(const Packet& packet)
  {
    Message(ml::trace, "%s:\n", __FUNCTION__);
    IoData.Received.packet = packet;
    IoData.Received.ok = 1;
    IoData.Received.Cond.Var.notify_one();
  }

protected:
  void SendCommand(Packet& packet)
  {
    IoData.Sended.packet = packet;
    IoData.Sended.ok = 1;
    IoData.Received.ok = 0;
  }

  Packet ReceiveAnswer(int timeoutMs)
  {
    IoData.Received.Cond.Wait([&] { return !BackgroundThread.Run || IoData.Received.ok; }, timeoutMs);

    if (IoData.Received.ok)
    {
      IoData.Received.ok = 0;
      return IoData.Received.packet;
    }

    return Packet();
  }

protected:
  void StartBackgroundThread()
  {
    StopBackgroundThread();

    BackgroundThread.Run = 1;
    BackgroundThread.Handler = std::thread(std::bind(&Manager::BackgroundProcess, this));
  }

  void StopBackgroundThread()
  {
    if (BackgroundThread.Handler.joinable())
    {
      BackgroundThread.Run = 0;
      BackgroundThread.Handler.join();
    }
  }

  virtual void BackgroundProcess()
  {
    while (BackgroundProcessOn())
    {
      std::this_thread::sleep_for(std::chrono::seconds(10));
    }
  }

  int BackgroundProcessOn()
  {
    return BackgroundThread.Run;
  }

private:
  struct
  {
    struct
    {
      int ok;
      Packet packet;
    } Sended;
    struct
    {
      int ok;
      Packet packet;

      struct
      {
        std::mutex Mutex;
        std::condition_variable Var;
        template <typename _Tboolexpression> void Wait(_Tboolexpression exp, size_t ms)
        {
          std::unique_lock<std::mutex> lk(Mutex);
          Var.wait_for(lk, std::chrono::milliseconds(ms), exp);
        }
      } Cond;
    } Received;
  } IoData = {};

  struct
  {
    std::thread Handler;
    int Run = 0;
  } BackgroundThread;
}; // namespace Template

//-------------------------------------------------------------------------------------------------
} // namespace Template
} // namespace Task
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
