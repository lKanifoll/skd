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
#include "common/locale.hpp"
#include "common/task_config.h"
#include "tasks/template.hpp"

#include <fstream>
#include <functional>
#include <string>
#include <thread>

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
  struct State
  {
    int Progress = 0;
    std::string Status = "STARTED";
    std::string Stage = "";
    std::string ErrorStatus = "";
    int Address = 0;
    bool Secure = 1;
  } Status;

public:
  Manager()
  {
    StartBackgroundThread();
  };
  ~Manager() override
  {
    StopBackgroundThread();
  };

  bool Init(int addr, const std::string& filename)
  {
    Message(ml::trace, "%s:\n", __FUNCTION__);

    if (IsActive())
      return false;

    ActiveFlag = true;
    Address = addr;
    UpdateFilename = filename;

    Status.Progress = 1;
    Status.Status = "STARTED";
    Status.Stage = "Starting the update process"_locale;
    Status.ErrorStatus = "";
    Status.Address = Address;
    Status.Secure = true;
  }

  void Reset()
  {
    Message(ml::trace, "%s:\n", __FUNCTION__);
  }

  bool IsActive() override
  {
    return ActiveFlag;
  }

  const State& GetStatus() const
  {
    return Status;
  }

protected:
  virtual void BackgroundProcess() override
  {
    RootEntry::Instance()->SetThreadName("Hal:Mkd:Upgrade");
    while (BackgroundProcessOn())
    {
      if (IsActive())
      {
        auto f = [&]() {
          Status.Stage = "Checking the update file"_locale;

          if (!CheckUpdateFile(UpdateFilename))
          {
            Message(ml::error, "CheckUpdateFile failed\n");
            Status.ErrorStatus = "Checking the update file failed"_locale;
            return;
          }

          Status.Progress += 1;
          Status.Stage = "Checking the firmware compatibility"_locale;

          Message(ml::debug, "Checking the firmware compatibility\n");
          if (!CmdCheckFirmwareCompatibility(UpdateFilename))
          {
            Message(ml::debug, "CmdCheckFirmwareCompatibility failed\n");
            Status.ErrorStatus = "Checking the firmware compatibility failed"_locale;
            CmdGoToApp();
            return;
          }

          Status.Progress += 2;

          if(Status.Secure == false)
          {
            Status.Stage = "Switching to the bootloader"_locale;

            if (CmdSwitchToBootloader())
            {
              Message(ml::debug, "CmdSwitchToBootloader complete\n");
              CmdResetSecureSession();
              std::this_thread::sleep_for(std::chrono::milliseconds(3000));
            }
            else
            {
              Message(ml::warning, "CmdSwitchToBootloader failed\n");
            }

            Status.Progress += 5;

            // Reset secure session
            //if(CmdResetSecureSession())
            //{
            //  Message(ml::debug, "CmdResetSecureSession complete\n");
            //}

            Status.Stage = "Checking the bootloader version"_locale;

            Message(ml::debug, "Checking the bootloader version\n");
            if (!CmdReadBootloaderVersion())
            {
              Message(ml::debug, "CmdReadBootloaderVersion failed\n");
              Status.ErrorStatus = "Checking the bootloader version failed"_locale;
              return;
            }

            Status.Progress += 1;
          }
          else
            Status.Progress += 6;

          Status.Stage = "Erasing the memory"_locale;

          if (CmdEraseMemory())
          {
            Message(ml::debug, "CmdEraseMemory complete\n");
            std::this_thread::sleep_for(std::chrono::milliseconds(3000));
          }
          else
          {
            Message(ml::warning, "CmdEraseMemory failed\n");
            Status.ErrorStatus = "Erasing the memory failed"_locale;
            CmdGoToApp();
            return;
          }

          Status.Progress += 5;
          Status.Stage = "Uploading the firmware"_locale;

          Message(ml::debug, "Updating the device firmware\n");
          if (!CmdUpdateFirmware(UpdateFilename))
          {
            Message(ml::debug, "CmdUpdateFirmware failed\n");
            Status.ErrorStatus = "Uploading the firmware failed"_locale;
            return;
          }

          Status.Progress += 1;
          Status.Stage = "Switching to the new application"_locale;

          Message(ml::debug, "Switching to the new application\n");
          if (!CmdGoToApp())
          {
            Message(ml::debug, "CmdGoToApp failed\n");
            Status.ErrorStatus = "Switching to the new application failed"_locale;
            return;
          }

          Status.Progress = 100;
          Status.Stage = "Update complete"_locale;

          Message(ml::warning, "Firmware upgrade was completed\n");
        };

        f();

        ActiveFlag = false;
        Status.Status = "STOPPED";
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
    packet += {static_cast<char>(Osdp::CmdType::KIRILLOV_APP_TO_BOOT)};
    packet.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    SendCommand(packet);
    return CheckAck(ReceiveAnswer(5000));
  }

  bool CmdEraseMemory()
  {
    Packet packet;
    packet.Header().ADDR = Address;
    packet.Header().CTRL.CRC = 1;
    packet += {static_cast<char>(Osdp::CmdType::KIRILLOV_BOOT_ERASE)};
    packet.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    SendCommand(packet);
    return CheckAck(ReceiveAnswer(5000));
  }

  bool CmdResetSecureSession()
  {
    Packet packet;
    packet.Header().ADDR = Address;
    packet.Header().CTRL.CRC = 1;
    packet += {static_cast<char>(Osdp::CmdType::KIRILLOV_SEC_RESET)};
    //packet.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    SendCommand(packet);    
    return true;
  }

  bool CmdProgramReset()
  {
    Packet packet;
    packet.Header().ADDR = Address;
    packet.Header().CTRL.CRC = 1;
    packet += {static_cast<char>(Osdp::CmdType::KIRILLOV_BOOT_RESET)};
    packet.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    SendCommand(packet);
    return CheckAck(ReceiveAnswer(5000));
  }

  bool CmdGoToApp()
  {
    Packet packet;
    packet.Header().ADDR = Address;
    packet.Header().CTRL.CRC = 1;
    packet += {static_cast<char>(Osdp::CmdType::KIRILLOV_BOOT_TO_APP)};
    packet.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    SendCommand(packet);
    return CheckAck(ReceiveAnswer(5000));
  }

  bool CmdReadBootloaderVersion()
  {
    Packet packet;
    packet.Header().ADDR = Address;
    packet.Header().CTRL.CRC = 1;
    packet += {static_cast<char>(Osdp::CmdType::KIRILLOV_BOOT_VER)};
    packet.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    SendCommand(packet);
    packet = ReceiveAnswer(5000);

    if (!IsValidReply(packet) || static_cast<unsigned char>(Osdp::RepType::KIRILLOV_BOOT_VER) != packet.REPLY())
      return false;

    auto data = packet.DATA();
    Message(ml::debug, "bootloader version: %hhu %hhu %hhu %hhu\n", data[0], data[1], data[2], data[3]);
    return true;
  }

  bool CmdCheckFirmwareCompatibility(const std::string& filename)
  {
    int DeviceModelVersion = -1;
    int FirmwareModelVersion = -1;

    {
      Packet packet;
      packet.Header().ADDR = Address;
      packet.Header().CTRL.CRC = 1;
      packet += {static_cast<char>(Osdp::CmdType::ID)};
      packet += {0};
      packet.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

      SendCommand(packet);
      packet = ReceiveAnswer(5000);

      if (!IsValidReply(packet) || static_cast<unsigned char>(Osdp::RepType::PDID) != packet.REPLY())
        return false;

      auto data = packet.DATA();
      Message(ml::debug, "model number: %hhu, model version: %hhu\n", data[3], data[4]);
      DeviceModelVersion = data[4];
    }

    try
    {
      size_t SearchingTailSize = 512;
      std::string BinaryFileTail;
      BinaryFileTail.reserve(SearchingTailSize);

      std::ifstream infile(filename);
      infile.seekg(0, std::ios_base::end);
      infile.seekg(static_cast<size_t>(infile.tellg()) - SearchingTailSize, std::ios_base::beg);

      std::string line;
      while (std::getline(infile, line))
      {
        if(line[0] != ':') continue;
        auto index = [](int value) { return 1 + value * 2; };
        auto len = [](int value) { return value * 2; };

        uint8_t recLen = std::stoi(line.substr(index(0), len(1)), nullptr, 16);
        uint8_t recTyp = std::stoi(line.substr(index(3), len(1)), nullptr, 16);
        switch (recTyp)
        {
        case 0x00:
        {
          for (int i = 0; i < recLen; i++)
          {
            if (char data = std::stoi(line.substr(index(4 + i), len(1)), nullptr, 16))
            {
              BinaryFileTail += data;
            }
          }
        }
        break;
        }
      }

      auto res = BinaryFileTail.find("MODEL_VERSION=");
      if (std::string::npos != res)
      {
        sscanf(BinaryFileTail.c_str() + res, "MODEL_VERSION=%d;", &FirmwareModelVersion);
        Message(ml::debug, "FirmwareModelVersion: %hhu\n", FirmwareModelVersion);
        if (DeviceModelVersion == FirmwareModelVersion && DeviceModelVersion > 0)
        {
          if(DeviceModelVersion == 2) Status.Secure = 0;
          return true;
        }
      }
    }
    catch (std::exception& e)
    {
      Message(ml::error, "error: %s\n", e.what());
    }

    return false;
  }

  bool CmdUpdateFirmwareStart(uint16_t baseAddr)
  {
    Packet packet;
    packet.Header().ADDR = Address;
    packet.Header().CTRL.CRC = 1;
    packet += {static_cast<char>(Osdp::CmdType::KIRILLOV_BOOT_FW_START)};
    packet += {static_cast<char>(baseAddr), static_cast<char>(baseAddr >> 8)};

    if (Message(ml::trace, "fw:"))
    {
      packet.print();
    }
    packet.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    SendCommand(packet);
    return CheckAck(ReceiveAnswer(5000));
  }

  bool CmdUpdateFirmwareNext(uint16_t addr, const char* data, uint16_t size)
  {
    Packet packet;
    packet.Header().ADDR = Address;
    packet.Header().CTRL.CRC = 1;
    packet += {static_cast<char>(Osdp::CmdType::KIRILLOV_BOOT_FW_NEXT)};
    packet += {static_cast<char>(addr), static_cast<char>(addr >> 8)};
    packet += {static_cast<char>(size), static_cast<char>(size >> 8)};
    packet.append(data, size);

    if (Message(ml::trace, "fw:"))
    {
      packet.print();
    }
    packet.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    SendCommand(packet);
    return CheckAck(ReceiveAnswer(5000));
  }

  bool CmdUpdateFirmware(const std::string& filename)
  {
    size_t StartProgress = Status.Progress;
    size_t StopProgress = 95;

    auto filesize = [](const std::string& filename) -> size_t {
      std::ifstream in(filename, std::ifstream::ate | std::ifstream::binary);
      return in.tellg();
    };

    try
    {
      float sizeofFile = filesize(filename);
      float readSize = 0;

      std::ifstream infile(filename);
      std::string line;
      while (std::getline(infile, line))
      {
        readSize += line.size();
        Status.Progress = StartProgress + (StopProgress - StartProgress) * (readSize / sizeofFile);

        auto index = [](int value) { return 1 + value * 2; };
        auto len = [](int value) { return value * 2; };

        uint8_t RecLen = std::stoi(line.substr(index(0), len(1)), nullptr, 16);
        uint8_t RecTyp = std::stoi(line.substr(index(3), len(1)), nullptr, 16);
        switch (RecTyp)
        {
        case 0x04:
        { //:[02]0000[04][0800]F2
          if (2 != RecLen)
          {
            Message(ml::error, "Unsupported record length %hhu\n", RecLen);
            return false;
          }

          uint16_t baseAddr;
          reinterpret_cast<char*>(&baseAddr)[1] = std::stoi(line.substr(index(4), len(1)), nullptr, 16);
          reinterpret_cast<char*>(&baseAddr)[0] = std::stoi(line.substr(index(5), len(1)), nullptr, 16);

          if (!CmdUpdateFirmwareStart(baseAddr))
          {
            Message(ml::error, "CmdUpdateFirmwareStart failed\n");
            return false;
          }
        }
        break;
        case 0x00:
        {
          uint16_t loadOffset;
          reinterpret_cast<char*>(&loadOffset)[1] = std::stoi(line.substr(index(1), len(1)), nullptr, 16);
          reinterpret_cast<char*>(&loadOffset)[0] = std::stoi(line.substr(index(2), len(1)), nullptr, 16);

          char data[256];
          for (int i = 0; i < RecLen; i++)
            data[i] = std::stoi(line.substr(index(4 + i), len(1)), nullptr, 16);

          if (!CmdUpdateFirmwareNext(loadOffset, data, RecLen))
          {
            Message(ml::error, "CmdUpdateFirmwareNext failed\n");
            return false;
          }
        }
        break;
        case 0x01:
        {
          Message(ml::warning, "CmdUpdateFirmware complete\n");
          return true;
        }
        break;
        default:
          Message(ml::warning, "Unsupported record type %hhu\n", RecTyp);
          break;
        }
      }
    }
    catch (std::exception& e)
    {
      Message(ml::error, "error: %s\n", e.what());
    }
    return false;
  }

  bool CheckAck(const Packet& packet)
  {
    return IsValidReply(packet) ? RepType::ACK == static_cast<RepType>(packet.REPLY()) : false;
  }

  bool CheckUpdateFile(const std::string& filename)
  {
    return std::ifstream(filename).good();
  }

private:
  bool ActiveFlag = false;
  int Address = -1;
  std::string UpdateFilename;
};

//-------------------------------------------------------------------------------------------------
} // namespace MkdFirmwareUpgrade
} // namespace Task
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
