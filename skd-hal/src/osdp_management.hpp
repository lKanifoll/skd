/**
 * @file     osdp_management.hpp
 * @brief    OSDP management layer
 * @details  This layer ensures management functions
 *  - change rs-485 line baudrate and timings
 *  - osdp-devices search
 *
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
#include "common/locale.hpp"
#include "common/task_config.h"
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
namespace Management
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
  };
  virtual ~Base()
  {
    Mqtt.OnMessageCallback = 0;
    Mqtt.OnConnectCallback = 0;
  };

protected:
  Mqtt::Client Mqtt{"MgmtBase:" + GetUuid(), true};
  std::string ConfigSetTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/set";
  std::string ConfigReplyTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/reply";

  struct Action
  {
    using ParserType = std::function<void(const Packet&)>;
    Packet packet;
    bool SkipTimeouts = false;

    Action(Packet __packet)
      : packet(__packet)
    {
    }
  };

  struct
  {
    std::list<Action> List;
    std::recursive_mutex Mutex;
    size_t IncompleteCounter;
    bool Paused;
  } Actions = {};

protected:
  /** @brief OSDP bus baudrate configurator
   */
  void SetOsdpBusBaudrate(size_t localBaudrate = 0)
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
    newPacket.Header().ADDR = InternalProxyAddress;
    newPacket.Header().CTRL.CRC = 1;
    newPacket += {static_cast<unsigned char>(CmdType::COMSET)};
    newPacket += {0};
    newPacket += {br[0], br[1], br[2], br[3]};
    newPacket.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
    Action action(newPacket);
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
  void SetOsdpDeviceBaudrate(int addr, int newaddr, int baudrate)
  {
    const char* br = reinterpret_cast<const char*>(&baudrate);
    Packet newPacket;
    newPacket.Header().ADDR = addr;
    newPacket.Header().CTRL.CRC = 1;
    newPacket += {static_cast<char>(CmdType::COMSET)};
    
    if(newaddr != addr)
      newPacket += {static_cast<char>(newaddr)};
    else 
      newPacket += {static_cast<char>(addr)};

    newPacket += {br[0], br[1], br[2], br[3]};
    newPacket.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

    std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
    Action action(newPacket);
    Actions.List.push_back(action);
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
    Message(ml::info, ">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
    if (topic == ConfigSetTopic)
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
          int newaddr = GetDeviceAddressByString(message["newaddress"].asString());

          if (addr < 0 || addr == InternalProxyAddress)
          {
            return;
          }

          if(newaddr == -1) // newaddress: "", when we do not change addr after searching 
          {
            newaddr = addr;
          }

          Message(ml::trace, "Get OSDP-device config command\n");

          SetOsdpBusBaudrate(message["curr-baudrate"].asInt());
          SetOsdpDeviceBaudrate(addr, newaddr, message["new-baudrate"].asInt());
          SetOsdpBusBaudrate(0);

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
      }
      catch (std::exception& e)
      {
        Message(ml::error, "Error: %s\n", e.what());
      }
    }
  }

  void MqttSubscribes()
  {
    Mqtt.subscribe(nullptr, ConfigSetTopic.c_str());
  }

private:
  __disallow_copy_and_move(Base);

  DeviceEnumerator DeviceEnum;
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
    if (Actions.List.empty())
      return ExternalParserCallback(std::move(packet));

    const Packet LastSendCommand = Actions.List.front().packet;

    /* Check the last command's response
     */
    {
      std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
      if (!Actions.Paused && Actions.IncompleteCounter)
      {
        const auto& lastAction = Actions.List.front();
        if (!IsValidReply(packet, lastAction.packet))
        {
          Message(ml::debug, "Last command execution failed\n");
          if (Actions.IncompleteCounter > LastSendCommand.CtrlPrms().Out.RetryCounter ||
              (!packet && lastAction.SkipTimeouts))
          {
            if (LastSendCommand.CtrlPrms().Out.RetryCounter)
            {
              Message(ml::debug, "Too many retries. Delete the command\n");
            }
            Actions.IncompleteCounter = 0;
            Actions.List.pop_front();
          }
        }
        else
        {
          Message(ml::trace, "Last command execution complete\n");
          Actions.IncompleteCounter = 0;
          Actions.List.pop_front();
        }
      }
    }

    if (!packet)
      return ExternalParserCallback(std::move(packet));

    auto REPLY = packet.REPLY();
    auto DATA = packet.DATA();

    switch (static_cast<RepType>(REPLY))
    {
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

      if (packet.Header().ADDR == InternalProxyAddress)
      {
        auto* baudrate = reinterpret_cast<const size_t*>(&DATA[1]);
        RootEntry::Instance()->UserData.CurrOsdpBusBaudrate = *baudrate;
        Message(ml::info, "OSDP line baudrate is: %zu.\n", RootEntry::Instance()->UserData.CurrOsdpBusBaudrate);
        std::this_thread::sleep_for(std::chrono::milliseconds(InternalProxyChangeBaudrateTimeoutMs));
      }
    }
    break;
    case RepType::PDID:
    {
      if (LastSendCommand.CMND() == static_cast<unsigned char>(CmdType::ID))
      {
        if (packet.Header().ADDR != InternalProxyAddress)
        {
          // Send CAP request also
          Action action(LastSendCommand);
          action.packet[0] = static_cast<char>(CmdType::CAP);

          std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
          Actions.List.push_back(action);
        }
      }
    }
    break;
    default:
    {
      Message(ml::trace, "Temporary unsupported packet type [%02X]\n", REPLY);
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
    if (!ExternalWriterCallback)
      return;

    /* Pause a current action if we have an incoming non-empty packet
     */
    Actions.Paused = !!packet;
    if (Actions.Paused)
      return ExternalWriterCallback(packet);

    if (!DeviceSearch.Enum.Empty())
    {
      if (Actions.List.empty() && PollReqWatcher.Check(InternalProxyAddress, 2))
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

          // The number of retries enough for the secure channel initialization
          action.packet.CtrlPrms().Out.RetryCounter = 4;
          action.SkipTimeouts = true;

          std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
          Actions.List.push_back(action);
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
    if (!Actions.List.empty())
    {
      std::lock_guard<std::recursive_mutex> lk(Actions.Mutex);
      if (!Actions.List.empty())
      {
        Packet outPacket = Actions.List.front().packet;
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
} // namespace Management
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
