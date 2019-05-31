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
#include "tasks/template.hpp"

#include <functional>
#include <thread>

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
  Manager()
  {
    StartBackgroundThread();
  };
  ~Manager() override
  {
    StopBackgroundThread();
  };

  bool Init(int addr)
  {
    PDEBUG("%s:\n", __FUNCTION__);

    if (IsActive())
      return false;

    ActiveFlag = true;
    Address = addr;
  }

  void Reset()
  {
    PDEBUG("%s:\n", __FUNCTION__);
  }

  bool IsActive() override
  {
    return ActiveFlag;
  }

protected:
  virtual void BackgroundProcess() override
  {
    while (BackgroundProcessOn())
    {
      if (IsActive())
      {
        ActiveFlag = false;

        auto f = [&]() {
          /*if (CmdSwitchToBootloader())
          {
            PDEBUG("CmdSwitchToBootloader complete\n");
            std::this_thread::sleep_for(std::chrono::milliseconds(1000));
          }
          else
          {
            PDEBUG("CmdSwitchToBootloader failed\n");
          }*/

          /*if (CmdEraseMemory())
          {
            PDEBUG("CmdEraseMemory complete\n");
            std::this_thread::sleep_for(std::chrono::milliseconds(1000));
          }
          else
          {
            PDEBUG("CmdEraseMemory failed\n");
            return;
          }*/

          if (!CmdProgramReset())
          {
            PDEBUG("CmdProgramReset failed\n");
            return;
          }

          PDEBUG("Firmware upgrade was completed\n");
        };

        f();
      }
      std::this_thread::sleep_for(std::chrono::milliseconds(100));
    }
  }

private:
  bool CmdSwitchToBootloader()
  {
    Packet packet;
    packet.Header().ADDR = Address;
    packet.Header().CTRL.CRC = 1;
    packet += {char(0xEE)};
    packet.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    SendCommand(packet);
    return CheckAck(ReceiveAnswer(1000));
  }

  bool CmdEraseMemory()
  {
    Packet packet;
    packet.Header().ADDR = Address;
    packet.Header().CTRL.CRC = 1;
    packet += {char(0x06)};
    packet.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    SendCommand(packet);
    return CheckAck(ReceiveAnswer(1000));
  }

  bool CmdProgramReset()
  {
    Packet packet;
    packet.Header().ADDR = Address;
    packet.Header().CTRL.CRC = 1;
    packet += {char(0x03)};
    packet.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    SendCommand(packet);
    return CheckAck(ReceiveAnswer(1000));
  }

  bool CheckAck(const Packet& packet)
  {
    return packet ? RepType::ACK == static_cast<RepType>(packet.REPLY()) : false;
  }

private:
  bool ActiveFlag = false;
  int Address = -1;
};

//-------------------------------------------------------------------------------------------------
} // namespace MkdFirmwareUpgrade
} // namespace Task
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
