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

#include <thread>

//-------------------------------------------------------------------------------------------------
#define PDEBUG // printf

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
    PDEBUG("%s:\n", __FUNCTION__);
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
    PDEBUG("%s:\n", __FUNCTION__);
    IoData.Received.packet = packet;
    IoData.Received.ok = 1;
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
    const int deltaMs = 2;
    do
    {
#pragma message "Change the code to use conditional variable"
      if (IoData.Received.ok)
      {
        IoData.Received.ok = 0;
        return IoData.Received.packet;
      }

      timeoutMs -= deltaMs;
      std::this_thread::sleep_for(std::chrono::milliseconds(deltaMs));
    } while (timeoutMs > 0);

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
      std::this_thread::sleep_for(std::chrono::seconds(1));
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
