/**
 * @file     mkd_firmware_upgrade.hpp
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

#include <list>
#include <mutex>

//-------------------------------------------------------------------------------------------------
#define PDEBUG printf

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Commands
{
namespace MkdFirmwareUpgrade
{
//-------------------------------------------------------------------------------------------------
class Manager
{
public:
  Manager() = default;
  ~Manager() = default;

  bool Init()
  {
    if (IsActive())
      return false;

    if (0) // Switch to bootloader
    {
      Packet newPacket;
      newPacket.Header().ADDR = Address;
      newPacket.Header().CTRL.CRC = 1;
      newPacket += {char(0xEE)};
      newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;
      std::lock_guard<std::mutex> lk(Commands.Mutex);
      Commands.List.push_back(newPacket);
    }
    if (1) // Erase memory
    {
      Packet newPacket;
      newPacket.Header().ADDR = Address;
      newPacket.Header().CTRL.CRC = 1;
      newPacket += {char(0x06)};
      newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;
      std::lock_guard<std::mutex> lk(Commands.Mutex);
      Commands.List.push_back(newPacket);
    }
    if (0) // program reset
    {
      Packet newPacket;
      newPacket.Header().ADDR = Address;
      newPacket.Header().CTRL.CRC = 1;
      newPacket += {char(0x03)};
      newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;
      std::lock_guard<std::mutex> lk(Commands.Mutex);
      Commands.List.push_back(newPacket);
    }

    return IsActive();
  }

  void Reset()
  {
  }

  Packet GetCommand()
  {
    return Packet();
  }

  void PutAnswer(const Packet& packet)
  {
  }

protected:
  bool IsActive()
  {
    std::lock_guard<std::mutex> lk(Commands.Mutex);
    return !Commands.List.empty();
  }

private:
  int Address;
  struct
  {
    std::list<Packet> List;
    std::mutex Mutex;
  } Commands;
};

//-------------------------------------------------------------------------------------------------
} // namespace MkdFirmwareUpgrade
} // namespace Commands
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
