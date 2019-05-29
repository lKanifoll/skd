/**
 * @file     osdp_service.hpp
 * @brief    OSDP service layer
 * @details  This layer ensures service functions
 *  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "commands/mkd_firmware_upgrade.hpp"
#include "mqtt_client.hpp"
#include "osdp_common.h"
#include "runtime/task_config.h"
#include "vendors.h"
#include "wiegand.h"

#include <jsoncpp/json/json.h>

#include <functional>
#include <list>
#include <mutex>
#include <string>

#include <cinttypes>
#include <cstring>

//-------------------------------------------------------------------------------------------------
#define PDEBUG printf

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Service
{
//-------------------------------------------------------------------------------------------------
class AccessCtrlFwUpdater
{
public:
  AccessCtrlFwUpdater(int addr)
    : Address(addr){};
  ~AccessCtrlFwUpdater() = default;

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
      std::lock_guard<std::mutex> lk(Mutex);
      CommandList.push_back(newPacket);
    }
    if (1) // Erase memory
    {
      Packet newPacket;
      newPacket.Header().ADDR = Address;
      newPacket.Header().CTRL.CRC = 1;
      newPacket += {char(0x06)};
      newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;
      std::lock_guard<std::mutex> lk(Mutex);
      CommandList.push_back(newPacket);
    }
    if (0) // program reset
    {
      Packet newPacket;
      newPacket.Header().ADDR = Address;
      newPacket.Header().CTRL.CRC = 1;
      newPacket += {char(0x03)};
      newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;
      std::lock_guard<std::mutex> lk(Mutex);
      CommandList.push_back(newPacket);
    }

    return IsActive();
  }

  bool IsActive()
  {
    std::lock_guard<std::mutex> lk(Mutex);
    return !CommandList.empty();
  }

  Packet& GetNextCommand()
  {
    std::lock_guard<std::mutex> lk(Mutex);
    return CommandList.front();
  }

  void ParseAnswer(const Packet& packet)
  {
    std::lock_guard<std::mutex> lk(Mutex);

    if (!packet)
    {
      PDEBUG("No answer. Stop the firmware update\n");
      CommandList.clear();
    }
    else
    {
      auto REPLY = packet.REPLY();
      auto DATA = packet.DATA();

      if (RepType::ACK == static_cast<RepType>(REPLY))
      {
        CommandList.pop_front();

        if (IsActive())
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
        CommandList.clear();
      }
    }
  }

private:
  const int Address;
  std::list<Packet> CommandList;
  std::mutex Mutex;
};

//-------------------------------------------------------------------------------------------------
class Base
{
public:
  Base() = default;
  virtual ~Base() = default;

protected:
  MqttClient Mqtt{GetUuid(), true};
  std::string EventsTopic = std::string("/") + RootEntry::Instance()->Settings().MachineId + "/events/hardware/service";
  std::string CommandsTopic =
      std::string("/") + RootEntry::Instance()->Settings().MachineId + "/commands/hardware/service";

  struct Action
  {
    using ParserType = std::function<void(const Packet&)>;
    Packet packet;
    ParserType parser;

    Action(Packet __packet, ParserType __parser = nullptr)
      : packet(__packet)
      , parser(__parser)
    {
    }
  };

  struct
  {
    std::list<Action> List;
    std::mutex Mutex;
    size_t LastActionCounter;

    AccessCtrlFwUpdater FwUpdater5{5};
  } Actions = {};

private:
  Base(Base&&) = delete;
  Base(const Base&) = delete;
  Base& operator=(Base&&) = delete;
  Base& operator=(const Base&) = delete;
};

//-------------------------------------------------------------------------------------------------
class Reader : protected virtual Base
{
public:
  Reader() = default;
  virtual ~Reader() = default;

  void ParseData(Packet&& packet)
  {
    if (1)
    {
      std::lock_guard<std::mutex> lk(Actions.Mutex);
      if (Actions.LastActionCounter)
      {
        if (!packet)
        {
          PDEBUG("Last command execution failed\n");
          const Packet& LastSendPacket = Actions.List.front().packet;
          if (Actions.LastActionCounter > LastSendPacket.CtrlPrms().RetryCounter)
          {
            if (Actions.List.front().parser)
              Actions.List.front().parser(packet);

            PDEBUG("Too many retries. Delete the command\n");
            Actions.LastActionCounter = 0;
            Actions.List.pop_front();
          }
        }
        else
        {
          if (Actions.List.front().parser)
            Actions.List.front().parser(packet);

          PDEBUG("Last command execution complete\n");
          Actions.LastActionCounter = 0;
          Actions.List.pop_front();
        }
      }
    }

    if (!packet && ExternalParserCallback)
    {
      ExternalParserCallback(std::move(packet));
      return;
    }

    auto REPLY = packet.REPLY();
    auto DATA = packet.DATA();

    switch (static_cast<RepType>(REPLY))
    {
    case RepType::ACK:
    {
    }
    break;
    default:
    {
      PDEBUG("Temporary unsupported packet type [%02X]\n", REPLY);
    }
    break;
    }

    if (ExternalParserCallback)
      ExternalParserCallback(std::move(packet));
  }

  void BindExternalParser(const std::function<void(Packet&& dref)>& callback)
  {
    ExternalParserCallback = callback;
  }

private:
  Reader(Reader&&) = delete;
  Reader(const Reader&) = delete;
  Reader& operator=(Reader&&) = delete;
  Reader& operator=(const Reader&) = delete;

private:
  std::function<void(Packet&& dref)> ExternalParserCallback = nullptr;
}; // namespace Osdp

//-------------------------------------------------------------------------------------------------
class Writer : protected virtual Base
{
public:
  Writer()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback =
        std::bind(&Writer::MqttOnMessageCallback, this, std::placeholders::_1, std::placeholders::_2);
    Mqtt.OnConnectCallback = std::bind(&Writer::MqttOnConnectCallback, this);

    SetOsdpProxyBaudrate();
    if (Actions.FwUpdater5.Init())
    {
      std::lock_guard<std::mutex> lk(Actions.Mutex);
      Actions.List.push_back(Action(Actions.FwUpdater5.GetNextCommand(), 0));
    }
  };
  virtual ~Writer()
  {
    Mqtt.unsubscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback = 0;
    Mqtt.OnConnectCallback = 0;
  };

  void WriteData(Packet& packet)
  {
    if (!packet)
      return;

    if (packet.CMND() == static_cast<unsigned char>(CmdType::POLL))
    {
      std::lock_guard<std::mutex> lk(Actions.Mutex);
      if (!Actions.List.empty())
      {
        if (ExternalWriterCallback)
        {
          Packet& outPacket = Actions.List.front().packet;
#ifdef PDEBUG
          PDEBUG(Actions.LastActionCounter ? "Resend last command: " : "Send new command: ");
          outPacket.print();
#endif
          Actions.LastActionCounter++;
          ExternalWriterCallback(outPacket);
        }
        return;
      }
    }

    if (ExternalWriterCallback)
      ExternalWriterCallback(packet);
  }

  void BindExternalWriter(const std::function<void(Packet& ref)>& callback)
  {
    ExternalWriterCallback = callback;
  }

protected:
  void MqttOnMessageCallback(const std::string& topic, const Json::Value& message)
  {
    PDEBUG(">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
    if (topic == CommandsTopic)
    {
      try
      {
        ;
      }
      catch (std::exception& e)
      {
        PDEBUG("Error: %s\n", e.what());
      }
    }
  }

  void MqttOnConnectCallback()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
  }

  void SetOsdpProxyBaudrate()
  {
    size_t baudrate = RootEntry::Instance()->Settings().OsdpBusBaudrate;
    if (!baudrate)
      return;

    const char* br = reinterpret_cast<const char*>(&baudrate);
    Packet newPacket;
    newPacket.Header().ADDR = 0;
    newPacket.Header().CTRL.CRC = 1;
    newPacket += {static_cast<unsigned char>(CmdType::COMSET)};
    newPacket += {0};
    newPacket += {br[0], br[1], br[2], br[3]};
    newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    std::lock_guard<std::mutex> lk(Actions.Mutex);
    Actions.List.push_back(Action(newPacket));
  }

private:
  Writer(Writer&&) = delete;
  Writer(const Writer&) = delete;
  Writer& operator=(Writer&&) = delete;
  Writer& operator=(const Writer&) = delete;

private:
  std::function<void(Packet& ref)> ExternalWriterCallback = nullptr;
};

//-------------------------------------------------------------------------------------------------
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

//-------------------------------------------------------------------------------------------------
} // namespace Service
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
