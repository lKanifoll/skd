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
#include "mqtt_client.hpp"
#include "osdp_common.h"
#include "runtime/task_config.h"
#include "tasks/mkd_firmware_upgrade.hpp"
#include "vendors.h"
#include "wiegand.h"

#include <jsoncpp/json/json.h>

#include <functional>
#include <list>
#include <memory>
#include <mutex>
#include <string>
#include <thread>

#include <cinttypes>
#include <cstring>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Service
{
//-------------------------------------------------------------------------------------------------
class Base
{
public:
  Base()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback =
        std::bind(&Base::MqttOnMessageCallback, this, std::placeholders::_1, std::placeholders::_2);
    Mqtt.OnConnectCallback = std::bind(&Base::MqttOnConnectCallback, this);

    if (Actions.TaskList.empty())
    {
      auto fwu = std::make_shared<Task::MkdFirmwareUpgrade::Manager>();
      fwu->Init(5, "OSDPConverter_stm32F030RC_HAL.hex");
      Actions.TaskList.push_back(fwu);
    }
  };
  virtual ~Base()
  {
    Mqtt.unsubscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback = 0;
    Mqtt.OnConnectCallback = 0;
  };

protected:
  MqttClient Mqtt{GetUuid(), true};
  std::string EventsTopic = std::string("/") + RootEntry::Instance()->Settings().MachineId + "/events/hardware";
  std::string CommandsTopic = std::string("/") + RootEntry::Instance()->Settings().MachineId + "/commands/hardware";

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
    std::recursive_mutex Mutex;
    size_t LastActionCounter;

    std::vector<std::shared_ptr<Task::Template::Manager>> TaskList;
  } Actions = {};

  std::function<void(const Packet&)> ParseAnswerHandler(std::shared_ptr<Task::Template::Manager> task)
  {
    return std::bind(&Base::__ParseAnswerHandler, this, std::placeholders::_1, task);
  }

  void __ParseAnswerHandler(const Packet& packet, std::shared_ptr<Task::Template::Manager>& task)
  {
    Message(ml::trace, "%s:\n", __FUNCTION__);
    task->__PutAnswer(packet);
  }

protected:
  /* @brief OSDP bus baudrate configurator
   */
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

    std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
    Actions.List.push_back(Action(newPacket));
  }

  /* @brief OSDP devices status checker
   */
  bool CheckOsdpDeviceStatus(int addr)
  {
    if (addr >= OsdpDeviceStatus.MaxAddr || OsdpDeviceStatus.PollStatus[addr])
      return false;

    auto SendReportRequest = [&](CmdType cmd, const std::string& data = "") {
      Packet newPacket;
      newPacket.Header().ADDR = addr;
      newPacket.Header().CTRL.CRC = 1;
      newPacket += {static_cast<char>(cmd)};
      newPacket += data;
      newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;
      std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
      Actions.List.push_back(Action(newPacket));
    };

    SendReportRequest(CmdType::ID, {0x00});
    SendReportRequest(CmdType::LSTAT);
    SendReportRequest(CmdType::ISTAT);
    SendReportRequest(CmdType::OSTAT);
    SendReportRequest(CmdType::RSTAT);
    return OsdpDeviceStatus.PollStatus[addr] = true;
  }
  bool CheckOsdpProxyStatus()
  {
    int addr = 0;
    if (OsdpDeviceStatus.PollStatus[addr])
      return false;

    auto SendReportRequest = [&](CmdType cmd) {
      Packet newPacket;
      newPacket.Header().ADDR = addr;
      newPacket.Header().CTRL.CRC = 1;
      newPacket += {static_cast<char>(cmd)};
      std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
      Actions.List.push_back(Action(newPacket));
    };

    SendReportRequest(CmdType::LSTAT);
    SendReportRequest(CmdType::ISTAT);
    return OsdpDeviceStatus.PollStatus[addr] = true;
  }
  struct
  {
    const int MaxAddr = 0x7F;
    bool PollStatus[0x7F /*MaxAddr*/] = {};
  } OsdpDeviceStatus;

  /* @brief Link status checker
   */
  void CheckLinkStatus(const Packet& packet)
  {
    auto IsLinkOk = [&](int addr) { return LinkStatus.ErrCnt[addr] < LinkStatus.MaxErr; };

    int addr = packet.Header().ADDR;

    if (0 == addr || addr >= OsdpDeviceStatus.MaxAddr)
      return;

    if (!packet && IsLinkOk(addr))
    {
      LinkStatus.ErrCnt[addr]++;
      if (!IsLinkOk(addr))
      {
        Message(ml::info, "Device %d is offline\n", addr);
      }
    }

    if (packet && !IsLinkOk(addr))
      Message(ml::info, "Device %d is online\n", addr);

    if (packet)
      LinkStatus.ErrCnt[addr] = 0;
  }
  struct
  {
    const int MaxAddr = 0x7F;
    const int MaxErr = RootEntry::Instance()->Settings().NumberOfCommandRetries + 1;
    int ErrCnt[0x7F /*MaxAddr*/] = {};
  } LinkStatus;

protected:
  void MqttOnMessageCallback(const std::string& topic, const Json::Value& message)
  {
    Message(ml::trace, ">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
    if (topic == CommandsTopic)
    {
      try
      {
        std::string type = message["type"].asString();
        if (type == "STATUS")
        {
          Message(ml::info, "Get STATUS command\n");
          for (int i = 0; i < OsdpDeviceStatus.MaxAddr; i++)
            OsdpDeviceStatus.PollStatus[i] = false;
        }
      }
      catch (std::exception& e)
      {
        Message(ml::error, "Error: %s\n", e.what());
      }
    }
  }

  void MqttOnConnectCallback()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
  }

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
    /* Check the last command's response
     */
    if (!packet.CtrlPrms().OutOfFlow)
    {
      std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
      if (Actions.LastActionCounter)
      {
        if (!IsValidAnswer(packet))
        {
          Message(ml::debug, "Last command execution failed\n");
          const Packet& LastSendPacket = Actions.List.front().packet;
          if (Actions.LastActionCounter > LastSendPacket.CtrlPrms().RetryCounter)
          {
            if (Actions.List.front().parser)
              Actions.List.front().parser(packet);

            Message(ml::debug, "Too many retries. Delete the command\n");
            Actions.LastActionCounter = 0;
            Actions.List.pop_front();
          }
        }
        else
        {
          if (Actions.List.front().parser)
            Actions.List.front().parser(packet);

          Message(ml::trace, "Last command execution complete\n");
          Actions.LastActionCounter = 0;
          Actions.List.pop_front();
        }
      }
    }

    CheckLinkStatus(packet);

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
    case RepType::RAW:
    case RepType::PDID:
    case RepType::LSTATR:
    case RepType::ISTATR:
    case RepType::OSTATR:
    case RepType::RSTATR:
    {
    }
    break;
    default:
    {
      Message(ml::debug, "Temporary unsupported packet type [%02X]\n", REPLY);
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
    SetOsdpProxyBaudrate();
  };
  virtual ~Writer() = default;

  void WriteData(Packet& packet)
  {
    if (!packet)
      return;
    if (!ExternalWriterCallback)
      return;

    /* Check the incoming packet and update the OSDP device status
     */
    if (packet.CMND() == static_cast<unsigned char>(CmdType::POLL))
    {
      if (0 == packet.Header().ADDR)
      {
        CheckOsdpProxyStatus();
      }
      else
      {
        CheckOsdpDeviceStatus(packet.Header().ADDR);
      }
    }

    /* Parse all exist tasks
     */
    {
      std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
      auto itr = Actions.TaskList.begin();
      while (itr != Actions.TaskList.end())
      {
        auto& task = *itr;
        if (task->IsActive())
        {
          Packet command;
          if (task->__GetCommand(command))
          {
            Actions.List.push_back(Action(command, ParseAnswerHandler(task)));
          }
          itr++;
        }
        else
        {
          itr = Actions.TaskList.erase(itr);
        }
      }
    }

    /* Send the own command or the incoming packet
     */
    if (Actions.LastActionCounter ||
        packet.CMND() == static_cast<unsigned char>(CmdType::POLL) && PollReqWatcher.Check(packet.Header().ADDR, 2))
    {
      std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
      if (!Actions.List.empty())
      {
        Packet& outPacket = Actions.List.front().packet;
        if (Message(ml::debug, Actions.LastActionCounter ? "Resend last command: " : "Send new command: "))
        {
          outPacket.print();
        }
        PollReqWatcher.Reset(packet.Header().ADDR);
        Actions.LastActionCounter++;
        return ExternalWriterCallback(outPacket);
      }
    }

    return ExternalWriterCallback(packet);
  }

  void BindExternalWriter(const std::function<void(Packet& ref)>& callback)
  {
    ExternalWriterCallback = callback;
  }

private:
  Writer(Writer&&) = delete;
  Writer(const Writer&) = delete;
  Writer& operator=(Writer&&) = delete;
  Writer& operator=(const Writer&) = delete;

private:
  std::function<void(Packet& ref)> ExternalWriterCallback = nullptr;
  PollWatcher PollReqWatcher;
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
