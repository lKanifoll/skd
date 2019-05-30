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
#define PDEBUG printf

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

  virtual void Reset()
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
    return false;
  }

protected:
  void SendCommand(Packet& packet)
  {
    Base.Sended.packet = packet;
    Base.Sended.ok = 1;
  }

  Packet ReceiveAnswer(int timeoutMs)
  {
    const int deltaMs = 2;
    do
    {
      if (Base.Received.ok)
        return Base.Received.packet;

      timeoutMs -= deltaMs;
      std::this_thread::sleep_for(std::chrono::milliseconds(deltaMs));
    } while (timeoutMs > 0);

    return Packet();
  }

protected:
  bool __GetCommand(Packet& packet)
  {
    if (Base.Sended.ok)
    {
      Base.Sended.ok = 0;
      packet = Base.Sended.packet;
      return true;
    }
    return false;
  }

  void __PutAnswer(Packet& packet)
  {
    Base.Received.packet = packet;
    Base.Received.ok = 1;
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
  } Base = {};
};

//-------------------------------------------------------------------------------------------------
} // namespace Template
} // namespace Task
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
