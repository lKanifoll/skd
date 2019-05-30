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
#include "tasks/template.hpp"
#include "osdp_common.h"
#include "runtime/task_config.h"

#include <functional>
#include <list>
#include <mutex>

//-------------------------------------------------------------------------------------------------
#define PDEBUG printf

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Task
{
namespace MkdFirmwareUpgrade
{
//-------------------------------------------------------------------------------------------------
class Manager : public Template::Manager
{
public:
  struct ListEntry
  {
    Packet Command;
    size_t DelayMs = 0;
  };

public:
  Manager() = default;
  virtual ~Manager() = default;

  bool Init(int Address)
  {
    PDEBUG("%s:\n", __FUNCTION__);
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
    if (0) // Erase memory
    {
      Packet newPacket;
      newPacket.Header().ADDR = Address;
      newPacket.Header().CTRL.CRC = 1;
      newPacket += {char(0x06)};
      newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;
      std::lock_guard<std::mutex> lk(Commands.Mutex);
      Commands.List.push_back(newPacket);
    }
    if (1) // program reset
    {
      Packet newPacket;
      newPacket.Header().ADDR = Address;
      newPacket.Header().CTRL.CRC = 1;
      newPacket += {char(0x03)};
      newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;
      std::lock_guard<std::mutex> lk(Commands.Mutex);
      Commands.List.push_back(newPacket);
    }

    Commands.AllowGetCmd = IsActive();
    return Commands.AllowGetCmd;
  }

  void Reset() override
  {
    PDEBUG("%s:\n", __FUNCTION__);
    std::lock_guard<std::mutex> lk(Commands.Mutex);
    Commands.List.clear();
  }

  Packet GetCommand() override
  {
    PDEBUG("%s:\n", __FUNCTION__);
    Packet packet;

    std::lock_guard<std::mutex> lk(Commands.Mutex);
    if (Commands.AllowGetCmd && !Commands.List.empty())
    {
      std::swap(packet, Commands.List.front());
      Commands.List.pop_front();
      Commands.AllowGetCmd = false;
    }

    return packet;
  }

  void PutAnswer(const Packet& packet) override
  {
    PDEBUG("%s:\n", __FUNCTION__);
    if (!packet)
    {
      PDEBUG("No answer. Stop the firmware update\n");
      Reset();
    }
    else
    {
      auto REPLY = packet.REPLY();
      auto DATA = packet.DATA();

      if (RepType::ACK == static_cast<RepType>(REPLY))
      {
        Commands.AllowGetCmd = IsActive();
        if (Commands.AllowGetCmd)
        {
          PDEBUG("Valid Answer. Prepare the Next command\n");
        }
        else
        {
          PDEBUG("The firmware update is complete succesfully\n");
        }
      }
      else
      {
        PDEBUG("Invalid Answer. Stop the firmware update\n");
        Reset();
      }
    }
  }

  bool IsActive()
  {
    std::lock_guard<std::mutex> lk(Commands.Mutex);
    return !Commands.List.empty();
  }

private:
  struct
  {
    std::list<Packet> List;
    std::mutex Mutex;
    bool AllowGetCmd;
  } Commands = {};
};

//-------------------------------------------------------------------------------------------------
} // namespace MkdFirmwareUpgrade
} // namespace Task
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
