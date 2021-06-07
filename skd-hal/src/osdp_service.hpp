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
#include "hw_enumerator.hpp"
#include "mqtt_client.hpp"
#include "osdp_common.h"
#include "redis_client.hpp"
#include "runtime/locale.hpp"
#include "runtime/task_config.h"
#include "tasks/mkd_firmware_upgrade.hpp"
#include "tasks/mkd_offline_mode_ctrl.hpp"
#include "tasks/osdp_link_up_reconf.hpp"
#include "vendors.h"
#include "wiegand.h"

#include <jsoncpp/json/json.h>

#include <functional>
#include <list>
#include <memory>
#include <mutex>
#include <set>
#include <string>
#include <thread>
#include <vector>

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
    MqttSubscribes();
    Mqtt.OnMessageCallback =
        std::bind(&Base::MqttOnMessageCallback, this, std::placeholders::_1, std::placeholders::_2);
    Mqtt.OnConnectCallback = std::bind(&Base::MqttSubscribes, this);

    Actions.TaskList.push_back(MkdOfflineModeManager);
    SendMkdUpdateCommonStatus("STOPPED");
  };
  virtual ~Base()
  {
    Mqtt.unsubscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback = 0;
    Mqtt.OnConnectCallback = 0;
  };

protected:
  Mqtt::Client Mqtt{"ServBase:" + GetUuid(), true};
  std::string EventsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/events/hardware";
  std::string CommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/commands/hardware";
  std::string MkdUpdateEventsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/osdp_update/events";
  std::string MkdUpdateCommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/osdp_update/commands";
  std::string ConfigSetTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/set";
  std::string ConfigReplyTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/reply";

  struct Action
  {
    using ParserType = std::function<void(const Packet&)>;
    Packet packet;
    ParserType parser;
    bool HighPriority;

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
    size_t IncompleteCounter;
    bool Paused;

    std::vector<std::shared_ptr<Task::Template::Manager>> TaskList;

    bool HighPrioritySend()
    {
      return !List.empty() && List.front().HighPriority;
    }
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
  /** @brief OSDP bus baudrate configurator
   */
  void SetOsdpBusBaudrate(size_t localBaudrate = 0, bool highPriorityCmd = false)
  {
    size_t baudrate = localBaudrate ? localBaudrate : RootEntry::Instance()->Settings().OsdpBusBaudrate;

    // If there is no this parameter in command line parameters
    if (!localBaudrate && RootEntry::Instance()->Settings().DefaultOsdpBusBaudrate)
    {
      try
      {
        int configValue = -1;
        std::string configKey = "baudrate-line" + std::to_string(RootEntry::Instance()->Settings().ChannelId);
        Redis::Client rcli;
        rcli.SELECT(6);

        rcli.HGETALL("osdp-config", [&](const std::string& key, const std::string& val) {
          if (key == configKey)
            configValue = std::stoi(val);
          return configValue >= 0;
        });

        if (configValue >= 0)
          baudrate = configValue;
        else
          rcli.HSET("osdp-config", configKey, std::to_string(baudrate));
      }
      catch (std::exception& e)
      {
        Message(ml::error, "Redis configuration error: %s\n", e.what());
      }
    }

    const char* br = reinterpret_cast<const char*>(&baudrate);
    Packet newPacket;
    newPacket.Header().ADDR = Osdp::InternalProxyAddress;
    newPacket.Header().CTRL.CRC = 1;
    newPacket += {static_cast<unsigned char>(CmdType::COMSET)};
    newPacket += {0};
    newPacket += {br[0], br[1], br[2], br[3]};
    newPacket.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
    Action action(newPacket);
    action.HighPriority = highPriorityCmd;
    Actions.List.push_back(action);

    RootEntry::Instance()->UserData.CurrOsdpBusBaudrate = baudrate;
  }

  /** @brief OSDP bus timings configurator
   */
  void SetOsdpBusTimings()
  {
    size_t busTimeoutMs = RootEntry::Instance()->Settings().OsdpBusTimeoutMs;
    {
      // If there is no this parameter in command line parameters
      if (RootEntry::Instance()->Settings().DefaultOsdpBusTimeoutMs)
      {
        try
        {
          int configValue = -1;
          std::string configKey = "interval-line" + std::to_string(RootEntry::Instance()->Settings().ChannelId);
          Redis::Client rcli;
          rcli.SELECT(6);

          rcli.HGETALL("osdp-config", [&](const std::string& key, const std::string& val) {
            if (key == configKey)
              configValue = std::stoi(val);
            return configValue >= 0;
          });

          if (configValue >= 0)
            busTimeoutMs = configValue;
          else
            rcli.HSET("osdp-config", configKey, std::to_string(busTimeoutMs));
        }
        catch (std::exception& e)
        {
          Message(ml::error, "Redis configuration error: %s\n", e.what());
        }
      }
    }
    RootEntry::Instance()->SettingsSetOsdpBusTimeoutMs(busTimeoutMs);

    size_t rwDelayTimeoutMs = RootEntry::Instance()->Settings().OsdpRwDelayTimeoutMs;
    {
      // If there is no this parameter in command line parameters
      if (RootEntry::Instance()->Settings().DefaultOsdpRwDelayTimeoutMs)
      {
        try
        {
          int configValue = -1;
          std::string configKey = "err-time-line" + std::to_string(RootEntry::Instance()->Settings().ChannelId);
          Redis::Client rcli;
          rcli.SELECT(6);

          rcli.HGETALL("osdp-config", [&](const std::string& key, const std::string& val) {
            if (key == configKey)
              configValue = std::stoi(val);
            return configValue >= 0;
          });

          if (configValue >= 0)
            rwDelayTimeoutMs = configValue;
          else
            rcli.HSET("osdp-config", configKey, std::to_string(rwDelayTimeoutMs));
        }
        catch (std::exception& e)
        {
          Message(ml::error, "Redis configuration error: %s\n", e.what());
        }
      }
    }
    RootEntry::Instance()->SettingsSetOsdpRwDelayTimeoutMs(rwDelayTimeoutMs);
  }

  /** @brief OSDP device comm settings setter
   */
  void SetOsdpDeviceBaudrate(int addr, int baudrate, bool highPriorityCmd = false)
  {
    const char* br = reinterpret_cast<const char*>(&baudrate);
    Packet newPacket;
    newPacket.Header().ADDR = addr;
    newPacket.Header().CTRL.CRC = 1;
    newPacket += {static_cast<char>(CmdType::COMSET)};
    newPacket += {static_cast<char>(addr)};
    newPacket += {br[0], br[1], br[2], br[3]};
    newPacket.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
    Action action(newPacket);
    action.HighPriority = highPriorityCmd;
    Actions.List.push_back(action);
  }

  /** @brief OSDP devices status checker
   */
  bool CheckOsdpDeviceStatus(int addr)
  {
    if (addr >= OsdpDeviceStatus.MaxAddr || OsdpDeviceStatus.PollStatus[addr])
      return false;

    if (!OsdpDeviceStatus.GoodIncomingPacket[addr])
      return false;

    auto SendReportRequest = [&](CmdType cmd, const std::string& data = "") {
      Packet newPacket;
      newPacket.Header().ADDR = addr;
      newPacket.Header().CTRL.CRC = 1;
      newPacket += {static_cast<char>(cmd)};
      newPacket += data;
      newPacket.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;
      std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
      for (const auto& x : Actions.List)
      {
        if (x.packet == newPacket)
        {
          Message(ml::info, "Skip an already existing packet\n");
          return;
        }
      }
      Actions.List.push_back(Action(newPacket));
    };

    SendReportRequest(CmdType::ID, {0x00});
    SendReportRequest(CmdType::CAP, {0x00});
    SendReportRequest(CmdType::LSTAT);
    SendReportRequest(CmdType::ISTAT);
    SendReportRequest(CmdType::OSTAT);
    SendReportRequest(CmdType::RSTAT);
    return OsdpDeviceStatus.PollStatus[addr] = true;
  }
  bool CheckOsdpProxyStatus()
  {
    int addr = Osdp::InternalProxyAddress;
    if (OsdpDeviceStatus.PollStatus[addr])
      return false;

    if (!OsdpDeviceStatus.GoodIncomingPacket[addr])
      return false;

    auto SendReportRequest = [&](CmdType cmd, const std::string& data = "") {
      Packet newPacket;
      newPacket.Header().ADDR = addr;
      newPacket.Header().CTRL.CRC = 1;
      newPacket += {static_cast<char>(cmd)};
      newPacket += data;
      newPacket.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;
      std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
      for (const auto& x : Actions.List)
      {
        if (x.packet == newPacket)
        {
          Message(ml::info, "Skip an already existing packet\n");
          return;
        }
      }
      Actions.List.push_back(Action(newPacket));
    };

    SendReportRequest(CmdType::ID, {0x00});
    SendReportRequest(CmdType::LSTAT);
    SendReportRequest(CmdType::ISTAT);
    return OsdpDeviceStatus.PollStatus[addr] = true;
  }
  void CleanOsdpDeviceStatus(int address = -1 /*-1 all devices*/)
  {
    if (address >= 0 && address < OsdpDeviceStatus.MaxAddr)
    {
      OsdpDeviceStatus.PollStatus[address] = false;
      OsdpDeviceStatus.GoodIncomingPacket[address] = false;
      LinkStatus.Initialized[address] = false;
      return;
    }
    for (int i = 0; i < OsdpDeviceStatus.MaxAddr; i++)
    {
      OsdpDeviceStatus.PollStatus[i] = false;
      OsdpDeviceStatus.GoodIncomingPacket[i] = false;
      LinkStatus.Initialized[i] = false;
    }
  }
  struct
  {
    const int MaxAddr = 0x7F;
    bool PollStatus[0x7F /*MaxAddr*/] = {};
    bool GoodIncomingPacket[0x7F /*MaxAddr*/] = {};
  } OsdpDeviceStatus;

  /** @brief Link status checker
   */
  void CheckLinkStatus(const Packet& packet)
  {
    if (CmdType::POLL != static_cast<CmdType>(packet.CtrlPrms().In.RequestCode))
      return; // Check only POLL packets replies

    auto IsLinkOk = [&](int addr) { return LinkStatus.ErrCnt[addr] < LinkStatus.MaxErr; };

    int addr = packet.Header().ADDR;

    if (0 > addr || addr >= OsdpDeviceStatus.MaxAddr)
      return;

    if (!IsValidReply(packet) && IsLinkOk(addr))
    {
      LinkStatus.ErrCnt[addr]++;
      if (!IsLinkOk(addr))
      {
        Message(ml::info, "Device %d is offline\n", addr);
        SendLinkStatusNotification(addr);
        CleanOsdpDeviceStatus(addr);

        if (Osdp::InternalProxyAddress == addr)
        {
          Message(ml::error, "OSDP-proxy device is offline\n");
          exit(2);
        }
      }
    }

    bool lastFailState = !IsLinkOk(addr);

    if (IsValidReply(packet))
    {
      LinkStatus.ErrCnt[addr] = 0;
      if (lastFailState || !LinkStatus.Initialized[addr])
      {
        Message(ml::info, "Device %d is online\n", addr);
        SendLinkStatusNotification(addr);
      }

      if (!OsdpDeviceStatus.GoodIncomingPacket[addr])
      {
        OsdpDeviceStatus.GoodIncomingPacket[addr] = true;
        LinkUpReconfigurator->Run(addr);
      }
    }

    LinkStatus.Initialized[addr] = true;
    MkdOfflineModeManager->SetMkdLinkStatus(addr, IsLinkOk(addr));
  }
  void SendLinkStatusNotification(int address = -1 /*-1 all devices*/)
  {
    auto IsLinkOk = [&](int addr) { return LinkStatus.ErrCnt[addr] < LinkStatus.MaxErr; };

    auto SendStatusEvent = [&](int addr, const std::string& subdev, const std::string& status,
                               const std::string& description = "") {
      Json::Value newEvent;
      newEvent["type"] = "STATUS";
      newEvent["device_addr"] = MakeDeviceAddressString(addr);
      newEvent["subdev_addr"] = subdev;
      newEvent["status"] = status;
      newEvent["description"] = description;

      const std::string NewMqttEvent = newEvent.toStyledString();
      if (NewMqttEvent.size())
      {
        Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
        Mqtt.publish(nullptr, EventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
      }
    };

    DeviceEnum.ForEach([&](const DeviceEnumerator::Device& device) {
      if (-1 != address && device.Addr != address)
        return;

      if (IsLinkOk(device.Addr))
        SendStatusEvent(device.Addr, "/link", "OK");
      else
        SendStatusEvent(device.Addr, "/link", "ERROR", "Lost connection with the device"_locale);
    });
  }
  struct
  {
    const int MaxAddr = 0x7F;
    const int MaxErr = RootEntry::Instance()->Settings().NumberOfLinkErrors;
    int ErrCnt[0x7F /*MaxAddr*/] = {};
    bool Initialized[0x7F /*MaxAddr*/] = {};
  } LinkStatus;

  std::string CheckMkdUpdateFile(const std::string& filename)
  {
    if (!RootEntry::Instance()->Settings().MkdFirmwareDecoder.empty())
    {
      std::string hexFilename = "/tmp/" + GetUuid() + ".hex";
      std::string command = RootEntry::Instance()->Settings().MkdFirmwareDecoder;
      command += " -i " + filename;
      command += " -o " + hexFilename;

      if (0 == system(command.c_str()))
      {
        return hexFilename;
      }
      else
      {
        Message(ml::error, "Failed to run external program:%s\n", strerror(errno));
      }
    }
    return "";
  }

  Task::MkdFirmwareUpgrade::Manager* GetMkdUpdateTask(int addr)
  {
    for (auto& x : Actions.TaskList)
    {
      Task::MkdFirmwareUpgrade::Manager* res = dynamic_cast<Task::MkdFirmwareUpgrade::Manager*>(x.get());
      if (res && res->GetStatus().Address == addr)
      {
        return res;
      }
    }
    return nullptr;
  }

  void SendMkdUpdateStatus(const Task::MkdFirmwareUpgrade::Manager& task)
  {
    Json::Value newEvent;
    newEvent["type"] = "STATUS";
    newEvent["device_addr"] = MakeDeviceAddressString(task.GetStatus().Address);
    newEvent["status"] = task.GetStatus().Status;
    newEvent["progress"] = task.GetStatus().Progress;
    newEvent["stage"] = task.GetStatus().Stage;

    if (!task.GetStatus().ErrorStatus.empty())
      newEvent["error_status"] = task.GetStatus().ErrorStatus;

    const std::string NewMqttEvent = newEvent.toStyledString();
    if (NewMqttEvent.size())
    {
      Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
      Mqtt.publish(nullptr, MkdUpdateEventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
    }
  }
  void SendMkdUpdateStatus(const std::shared_ptr<Task::Template::Manager>& task)
  {
    Task::MkdFirmwareUpgrade::Manager* res = dynamic_cast<Task::MkdFirmwareUpgrade::Manager*>(task.get());
    if (res)
      SendMkdUpdateStatus(*res);
  }
  void SendMkdUpdateCommonStatus(const std::string status)
  {
    Json::Value newEvent;
    newEvent["type"] = "STATUS";
    newEvent["status"] = status;

    const std::string NewMqttEvent = newEvent.toStyledString();
    if (NewMqttEvent.size())
    {
      Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
      Mqtt.publish(nullptr, MkdUpdateEventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
    }
  }

  struct
  {
    DeviceSearchEnumerator Enum;
    size_t Delay;
    bool FixBaudrate;
  } DeviceSearch = {};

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
          Message(ml::trace, "Get STATUS command\n");
          SendLinkStatusNotification();
          RootEntry::Instance()->UserData.ClearOsdpAppLayerCache = true;
          CleanOsdpDeviceStatus();
        }
      }
      catch (std::exception& e)
      {
        Message(ml::error, "Error: %s\n", e.what());
      }
    }
    else if (topic == MkdUpdateCommandsTopic)
    {
      try
      {
        std::string type = message["type"].asString();
        if (type == "STATUS")
        {
          Message(ml::trace, "Get STATUS command\n");

          std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);

          for (auto& x : Actions.TaskList)
          {
            Task::MkdFirmwareUpgrade::Manager* res = dynamic_cast<Task::MkdFirmwareUpgrade::Manager*>(x.get());
            if (res)
            {
              SendMkdUpdateStatus(*res);
            }
          }
        }
        else if (type == "START")
        {
          Message(ml::info, "Get START command\n");
          std::string update_path = message["update_path"].asString();

          auto updateFilename = CheckMkdUpdateFile(update_path);

          auto& devices = message["devices"];
          for (int i = 0; i < devices.size(); i++)
          {
            int addr = GetDeviceAddressByString(devices[i].asString());
            if (addr < 0)
              continue;

            std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);

            Task::MkdFirmwareUpgrade::Manager* res = GetMkdUpdateTask(addr);
            if (res)
            {
              Message(ml::error, "The update task for device %d is already running\n", addr);
              continue;
            }

            auto task = std::make_shared<Task::MkdFirmwareUpgrade::Manager>();
            task->Init(addr, updateFilename);
            Actions.TaskList.push_back(task);
          }
        }
      }
      catch (std::exception& e)
      {
        Message(ml::error, "Error: %s\n", e.what());
      }
    }
    else if (topic == ConfigSetTopic)
    {
      try
      {
        std::string type = message["type"].asString();
        if (type == "OSDP")
        {
          Message(ml::trace, "Get OSDP config command\n");

          Redis::Client rcli;
          rcli.SELECT(6);

          std::string channelId = std::to_string(RootEntry::Instance()->Settings().ChannelId);
          std::set<std::string> parameters = {"interval-line" + channelId, "err-time-line" + channelId,
                                              "baudrate-line" + channelId};

          for (auto it = message.begin(); it != message.end(); ++it)
          {
            if (parameters.end() != parameters.find(it.key().asString()))
            {
              rcli.HSET("osdp-config", it.key().asString(), std::to_string(it->asInt()));
              Message(ml::info, "Set OSDP config: %s = %d\n", it.key().asString().c_str(), it->asInt());
            }
          }

          SetOsdpBusTimings();
          SetOsdpBusBaudrate();

          Json::Value reply;
          reply["req_id"] = message["req_id"];
          reply["success"] = true;
          const std::string replyString = reply.toStyledString();
          if (replyString.size())
          {
            Message(ml::trace, "Send OSDP config reply: %s\n", replyString.c_str());
            Mqtt.publish(nullptr, ConfigReplyTopic.c_str(), replyString.size(), replyString.c_str(), 1 /*QoS*/);
          }
        }
        else if (type == "OSDP-device")
        {
          int addr = GetDeviceAddressByString(message["address"].asString());
          if (addr < 0 || addr == Osdp::InternalProxyAddress)
          {
            return;
          }

          Message(ml::trace, "Get OSDP-device config command\n");

          SetOsdpBusBaudrate(message["curr-baudrate"].asInt(), true);
          SetOsdpDeviceBaudrate(addr, message["new-baudrate"].asInt(), true);
          SetOsdpBusBaudrate(0, true);

          Json::Value reply;
          reply["req_id"] = message["req_id"];
          reply["success"] = true;
          const std::string replyString = reply.toStyledString();
          if (replyString.size())
          {
            Message(ml::trace, "Send OSDP-device config reply: %s\n", replyString.c_str());
            Mqtt.publish(nullptr, ConfigReplyTopic.c_str(), replyString.size(), replyString.c_str(), 1 /*QoS*/);
          }
        }
        else if ((type == "RELOAD HAL DEVICE LIST") || (type == "RELOAD REDUNDANCY CONFIG"))
        {
          RootEntry::Instance()->UserData.ClearOsdpAppLayerCache = true;

          std::vector<char> existedDevices(OsdpDeviceStatus.MaxAddr);
          DeviceEnum.ForEach([&](const DeviceEnumerator::Device& device) {
            if (device.Addr >= 0 && device.Addr < existedDevices.size())
            {
              existedDevices[device.Addr] = 1;
            }
          });

          for (int i = 0; i < existedDevices.size(); i++)
          {
            if (!existedDevices[i])
            {
              CleanOsdpDeviceStatus(i);
            }
          }
        }
        else if (type == "UPDATE HAL DEVICE LIST")
        {
          RootEntry::Instance()->UserData.ClearOsdpAppLayerCache = true;
          CleanOsdpDeviceStatus();
        }
      }
      catch (std::exception& e)
      {
        Message(ml::error, "Error: %s\n", e.what());
      }
    }
  }

  void MqttSubscribes()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
    Mqtt.subscribe(nullptr, MkdUpdateCommandsTopic.c_str());
    Mqtt.subscribe(nullptr, ConfigSetTopic.c_str());
  }

private:
  __disallow_copy_and_move(Base);

  DeviceEnumerator DeviceEnum;

  std::shared_ptr<Task::MkdOfflineModeCtrl::Manager> MkdOfflineModeManager =
      std::make_shared<Task::MkdOfflineModeCtrl::Manager>();

  std::shared_ptr<Task::LinkUpReconfiguration::Manager> LinkUpReconfigurator =
      std::make_shared<Task::LinkUpReconfiguration::Manager>();
};

//-------------------------------------------------------------------------------------------------
class Reader : protected virtual Base
{
public:
  Reader() = default;
  virtual ~Reader() = default;

  void ParseData(Packet&& packet)
  {
    if (!ExternalParserCallback)
      return;
    if (packet.CtrlPrms().OutOfFlow)
      return ExternalParserCallback(std::move(packet));

    /* Check the last command's response
     */
    {
      std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
      if (!Actions.Paused && Actions.IncompleteCounter)
      {
        if (!IsValidReply(packet))
        {
          Message(ml::debug, "Last command execution failed\n");
          const Packet& LastSendPacket = Actions.List.front().packet;
          if (Actions.IncompleteCounter > LastSendPacket.CtrlPrms().Out.RetryCounter)
          {
            if (Actions.List.front().parser)
            {
              Actions.List.front().parser(packet);
            }
            if (LastSendPacket.CtrlPrms().Out.RetryCounter)
            {
              Message(ml::debug, "Too many retries. Delete the command\n");
            }
            Actions.IncompleteCounter = 0;
            Actions.List.pop_front();
          }
        }
        else
        {
          if (Actions.List.front().parser)
            Actions.List.front().parser(packet);

          Message(ml::trace, "Last command execution complete\n");
          Actions.IncompleteCounter = 0;
          Actions.List.pop_front();
        }
      }
    }

    CheckLinkStatus(packet);

    if (!packet)
      return ExternalParserCallback(std::move(packet));

    auto REPLY = packet.REPLY();
    auto DATA = packet.DATA();

    switch (static_cast<RepType>(REPLY))
    {
    case RepType::ACK:
    case RepType::RAW:
    case RepType::KEYPPAD:
    case RepType::PDID:
    case RepType::LSTATR:
    case RepType::ISTATR:
    case RepType::OSTATR:
    case RepType::RSTATR:
    case RepType::MFGREP:
    case RepType::PDCAP:
    {
    }
    break;
    case RepType::NAK:
    {
      if (Message(ml::info, "[%hhu] Command failed with status NAK: ", packet.Header().ADDR))
      {
        const std::string error = NakCodeToString(DATA[0]);
        if (error.size())
        {
          Message(ml::info, mf::no_mark, "%02X - %s; ", DATA[0], error.c_str());
        }
        packet.print();
      }
    }
    break;
    case RepType::COM:
    {
      if (Message(ml::info, "[%hhu] PD Communications Configuration Report: ", packet.Header().ADDR))
        packet.print();

      if (packet.Header().ADDR == Osdp::InternalProxyAddress)
      {
        auto* baudrate = reinterpret_cast<const size_t*>(&DATA[1]);
        RootEntry::Instance()->UserData.CurrOsdpBusBaudrate = *baudrate;
        Message(ml::info, "OSDP line baudrate is: %zu\n", RootEntry::Instance()->UserData.CurrOsdpBusBaudrate);
      }
    }
    break;
    default:
    {
      Message(ml::debug, "Temporary unsupported packet type [%02X]\n", REPLY);
    }
    break;
    }

    return ExternalParserCallback(std::move(packet));
  }

  void BindExternalParser(const std::function<void(Packet&& dref)>& callback)
  {
    ExternalParserCallback = callback;
  }

private:
  __disallow_copy_and_move(Reader);

private:
  std::function<void(Packet&& dref)> ExternalParserCallback = nullptr;
}; // namespace Osdp

//-------------------------------------------------------------------------------------------------
class Writer : protected virtual Base
{
public:
  Writer()
  {
    SetOsdpBusTimings();
    SetOsdpBusBaudrate();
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
      if (Osdp::InternalProxyAddress == packet.Header().ADDR)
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
          SendMkdUpdateStatus(task);
          itr = Actions.TaskList.erase(itr);
        }
      }
    }

    /* Pause a current action if we have an incoming non-polling packet
     */
    Actions.Paused = packet.CMND() != static_cast<unsigned char>(CmdType::POLL);
    Actions.Paused |= packet.CtrlPrms().Out.Force;
    if (Actions.Paused)
      return ExternalWriterCallback(packet);

    if (!DeviceSearch.Enum.Empty())
    {
      if (Actions.List.empty())
      {
        Action action(DeviceSearch.Enum.GetNextIdPacket());
        if (action.packet)
        {
          auto baudrrate = DeviceSearch.Enum.GetCurrDevice().Baudrate;

          if (baudrrate && (baudrrate != RootEntry::Instance()->UserData.CurrOsdpBusBaudrate))
          {
            Message(ml::info, "Change Baudrate\n");
            DeviceSearch.FixBaudrate = true;
            SetOsdpBusBaudrate(baudrrate);
          }

          // Send this packet with high priority if we have a changed baudrate
          action.HighPriority = DeviceSearch.FixBaudrate;

          std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
          Actions.List.push_back(action);
          { // Send CAP request also
            action.packet[0] = static_cast<char>(CmdType::CAP);
            Actions.List.push_back(action);
          }
        }
      }
    }
    else
    {
      if (DeviceSearch.FixBaudrate)
      {
        Message(ml::info, "Restore Baudrate\n");
        DeviceSearch.FixBaudrate = false;
        SetOsdpBusBaudrate();
      }
    }

    /* Send the own command or the incoming packet
     */
    if (Actions.IncompleteCounter || Actions.HighPrioritySend() || PollReqWatcher.Check(packet.Header().ADDR, 2))
    {
      std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
      if (!Actions.List.empty())
      {
        Packet& outPacket = Actions.List.front().packet;
        if (Message(ml::debug, Actions.IncompleteCounter ? "Resend last command: " : "Send new command: "))
        {
          outPacket.print();
        }
        Actions.IncompleteCounter++;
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
  __disallow_copy_and_move(Writer);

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
  __disallow_copy_and_move(Common);
};

//-------------------------------------------------------------------------------------------------
} // namespace Service
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
