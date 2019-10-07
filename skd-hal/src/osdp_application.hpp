/**
 * @file     osdp_application.hpp
 * @brief    OSDP application layer
 * @details  This layer ensures ...
 *  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "mqtt_client.hpp"
#include "osdp_common.h"
#include "runtime/locale.hpp"
#include "runtime/task_config.h"
#include "vendors.h"
#include "wiegand.h"

#include <jsoncpp/json/json.h>

#include <list>
#include <mutex>
#include <string>
#include <vector>

#include <cinttypes>
#include <cstring>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Application
{
//-------------------------------------------------------------------------------------------------
class Base
{
public:
  Base() = default;
  virtual ~Base() = default;

protected:
  Mqtt::Client Mqtt{GetUuid(), true};
  std::string EventsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/events/hardware";
  std::string CommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/commands/hardware";
  std::string DeviceSearchEventsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/device_search/events";

  Vendors::OsdpIdParser OsdpIdParser{RootEntry::Instance()->Settings().VendorsConfigFile};

  struct
  {
    std::list<Packet> List;
    std::mutex Mutex;
    size_t IncompleteCounter;
    bool Paused;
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
    /* Check the last command's response
     */
    if (!packet.CtrlPrms().OutOfFlow)
    {
      std::lock_guard<std::mutex> lk(Actions.Mutex);
      if (!Actions.Paused && Actions.IncompleteCounter)
      {
        if (!IsValidAnswer(packet))
        {
          Message(ml::warning, "Last command execution failed\n");
          const Packet& LastSendPacket = Actions.List.front();
          if (Actions.IncompleteCounter > LastSendPacket.CtrlPrms().RetryCounter)
          {
            if (LastSendPacket.CtrlPrms().RetryCounter)
            {
              Message(ml::warning, "Too many retries. Delete the command\n");
            }
            Actions.IncompleteCounter = 0;
            Actions.List.pop_front();
          }
        }
        else
        {
          Message(ml::debug, "Last command execution complete\n");
          Actions.IncompleteCounter = 0;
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
    case RepType::RAW:
    {
      if (Message(ml::info, "[%hhu] Card Data Report, Raw Bit Array: ", packet.Header().ADDR))
        packet.print();

      std::string NewMqttEvent;

      const uint8_t readerNumber = DATA[0];
      const uint8_t formatCode = DATA[1];
      const uint16_t bitCount = DATA[2] | (DATA[3] << 8);
      const uint8_t* cardData = &DATA[4];

      if (formatCode == 0x01)
      {
        auto CardReadEvt = [&](uint64_t cardCode) {
          Message(ml::debug, "cardCode: %" PRIu64 " [%" PRIX64 "]\n", cardCode, cardCode);

          Json::Value newEvent;
          newEvent["timestamp"] = std::to_string(GetTimestampMs());
          newEvent["type"] = "CARD READ";
          newEvent["data"] = static_cast<Json::Value::UInt64>(cardCode);
          newEvent["device_addr"] = MakeDeviceAddressString(packet.Header().ADDR);
          newEvent["subdev_addr"] = "/reader/" + std::to_string(readerNumber);
          newEvent["subdev_type"] = "reader";
          return newEvent.toStyledString();
        };

        switch (bitCount)
        {
        case 26:
          NewMqttEvent = CardReadEvt(Wiegand::_26bit::GetFullCode(cardData));
          break;
        case 33:
          NewMqttEvent = CardReadEvt(Wiegand::_33bit::GetFullCode(cardData));
          break;
        case 34:
          NewMqttEvent = CardReadEvt(Wiegand::_34bit::GetFullCode(cardData));
          break;
        case 35:
          NewMqttEvent = CardReadEvt(Wiegand::_35bit::GetFullCode(cardData));
          break;
        case 37:
          NewMqttEvent = CardReadEvt(Wiegand::_37bit::GetFullCode(cardData));
          break;
        default:
          Message(ml::debug, "Temporary unsupported bitCount [%hu]\n", bitCount);
        }
      }
      else
      {
        Message(ml::debug, "Temporary unsupported formatCode [%02X]\n", formatCode);
      }

      if (NewMqttEvent.size())
      {
        Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
        Mqtt.publish(nullptr, EventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
      }
    }
    break;
    case RepType::PDID:
    {
      if (Message(ml::info, "[%hhu] Device Identification Report: ", packet.Header().ADDR))
        packet.print();

      Json::Value devDesc = OsdpIdParser.MakeDeviceDescription(&DATA[0]);
      Json::Value newEvent;
      newEvent["timestamp"] = std::to_string(GetTimestampMs());
      newEvent["type"] = "FOUND";
      newEvent["baudrate"] = static_cast<int>(RootEntry::Instance()->UserData.CurrOsdpBusBaudrate);
      newEvent["device"]["address"] = MakeDeviceAddressString(packet.Header().ADDR);
      newEvent["device"]["vendor"] = devDesc["vendor"];
      newEvent["device"]["hw_uuid"] = devDesc["hw_uuid"];
      newEvent["device"]["subdevices"] = devDesc["subdevices"];

      const std::string NewMqttEvent = newEvent.toStyledString();
      if (NewMqttEvent.size())
      {
        Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
        Mqtt.publish(nullptr, DeviceSearchEventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
      }
    }
    break;
    case RepType::LSTATR:
    {
      if (Message(ml::info, "[%hhu] Local Status Report: ", packet.Header().ADDR))
        packet.print();

      const std::string subdev = "/enclosure";
      if (0 == DATA[0] && 0 == DATA[1])
      {
        SendStatusEvent(packet.Header().ADDR, subdev, "OK");
      }
      else
      {
        /*Tamper status*/
        if (1 == DATA[0])
          SendStatusEvent(packet.Header().ADDR, subdev, "ERROR", "Tamper is detected"_locale);

        /*Power status*/
        if (1 == DATA[1])
          SendStatusEvent(packet.Header().ADDR, subdev, "ERROR", "Power failure is detected"_locale);
      }
    }
    break;
    case RepType::ISTATR:
    {
      if (Message(ml::info, "[%hhu] Input Status Report: ", packet.Header().ADDR))
        packet.print();

      auto SendInputEvent = [&](const std::string& subdev_type, const std::string& subdev, const std::string& event) {
        Json::Value newEvent;
        newEvent["timestamp"] = std::to_string(GetTimestampMs());
        newEvent["type"] = event;
        newEvent["device_addr"] = MakeDeviceAddressString(packet.Header().ADDR);
        newEvent["subdev_addr"] = subdev;
        newEvent["subdev_type"] = subdev_type;

        const std::string NewMqttEvent = newEvent.toStyledString();
        if (NewMqttEvent.size())
        {
          Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
          Mqtt.publish(nullptr, EventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
        }
      };

      for (size_t i = 0; i < packet.SizeofDATA(); i++)
      {
        if (!EventsFiler.CheckEventChange(packet.Header().ADDR, i, DATA[i], EventsFiler.ISTATRDataCache))
          continue;

        const std::string subdev_type = "input";
        const std::string subdev = "/input/" + std::to_string(i);
        if (0 == DATA[i])
        {
          SendStatusEvent(packet.Header().ADDR, subdev, "OK");
          SendInputEvent(subdev_type, subdev, "INACTIVE");
        }
        else if (1 == DATA[i])
        {
          SendStatusEvent(packet.Header().ADDR, subdev, "OK");
          SendInputEvent(subdev_type, subdev, "ACTIVE");
        }
        else if (2 == DATA[i])
        {
          SendStatusEvent(packet.Header().ADDR, subdev, "ERROR", "Short Circuit"_locale);
          SendInputEvent(subdev_type, subdev, "SHORT CIRCUIT");
        }
        else if (3 == DATA[i])
        {
          SendStatusEvent(packet.Header().ADDR, subdev, "ERROR", "Line Break"_locale);
          SendInputEvent(subdev_type, subdev, "LINE BREAK");
        }
        else
          SendStatusEvent(packet.Header().ADDR, subdev, "ERROR", "Unknown state"_locale);
      }
    }
    break;
    case RepType::OSTATR:
    {
      if (Message(ml::info, "[%hhu] Output Status Report: ", packet.Header().ADDR))
        packet.print();

      for (size_t i = 0; i < packet.SizeofDATA(); i++)
      {
        if (!EventsFiler.CheckEventChange(packet.Header().ADDR, i, DATA[i], EventsFiler.OSTATRDataCache))
          continue;

        const std::string subdev = "/output/" + std::to_string(i);
        if (0 == DATA[i])
          SendStatusEvent(packet.Header().ADDR, subdev, "OK", "Output is inactive");
        else if (1 == DATA[i])
          SendStatusEvent(packet.Header().ADDR, subdev, "OK", "Output is active");
        else
          SendStatusEvent(packet.Header().ADDR, subdev, "ERROR", "Unknown state"_locale);
      }
    }
    break;
    case RepType::RSTATR:
    {
      if (Message(ml::info, "[%hhu] Reader Status Report: ", packet.Header().ADDR))
        packet.print();

      for (size_t i = 0; i < packet.SizeofDATA(); i++)
      {
        if (!EventsFiler.CheckEventChange(packet.Header().ADDR, i, DATA[i], EventsFiler.RSTATRDataCache))
          continue;

        const std::string subdev = "/OSDP/RSTATR/" + std::to_string(i);
        if (0 == DATA[i])
          SendStatusEvent(packet.Header().ADDR, subdev, "OK");
        else if (1 == DATA[i])
          SendStatusEvent(packet.Header().ADDR, subdev, "OK", "Not connected");
        else if (2 == DATA[i])
          SendStatusEvent(packet.Header().ADDR, subdev, "ERROR", "Tamper is detected"_locale);
        else
          SendStatusEvent(packet.Header().ADDR, subdev, "ERROR", "Unknown state"_locale);
      }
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

protected:
  void SendStatusEvent(int addr, const std::string& subdev, const std::string& status,
                       const std::string& description = "")
  {
    Json::Value newEvent;
    newEvent["type"] = "STATUS";
    newEvent["device_addr"] = MakeDeviceAddressString(addr);
    newEvent["subdev_addr"] = subdev;
    newEvent["status"] = status;
    newEvent["description"] = description;
    newEvent["timestamp"] = std::to_string(GetTimestampMs());

    const std::string NewMqttEvent = newEvent.toStyledString();
    if (NewMqttEvent.size())
    {
      Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
      Mqtt.publish(nullptr, EventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
    }
  };

private:
  Reader(Reader&&) = delete;
  Reader(const Reader&) = delete;
  Reader& operator=(Reader&&) = delete;
  Reader& operator=(const Reader&) = delete;

private:
  std::function<void(Packet&& dref)> ExternalParserCallback = nullptr;
  struct
  {
    const size_t SizeofAddressMap = 128;
    const size_t SizeofDataMap = 128;
    std::vector<std::vector<int>> ISTATRDataCache{SizeofAddressMap, std::vector<int>(SizeofDataMap, -1)};
    std::vector<std::vector<int>> OSTATRDataCache{SizeofAddressMap, std::vector<int>(SizeofDataMap, -1)};
    std::vector<std::vector<int>> RSTATRDataCache{SizeofAddressMap, std::vector<int>(SizeofDataMap, -1)};

    bool CheckEventChange(int devAddr, int subdevAddr, unsigned char osdpData, std::vector<std::vector<int>>& cache)
    {
      if (RootEntry::Instance()->UserData.ClearOsdpAppLayerCache)
      {
        RootEntry::Instance()->UserData.ClearOsdpAppLayerCache = false;
        ClearCache();
      }

      try
      {
        auto& devData = cache.at(devAddr);
        auto& subdevData = devData.at(subdevAddr);

        if (osdpData != subdevData)
        {
          subdevData = osdpData;
          return true;
        }

        return false;
      }
      catch (std::exception& e)
      {
        Message(ml::warning, "excp: %s\n", e.what());
      }
      return true;
    }

    void ClearCache()
    {
      ISTATRDataCache = std::vector<std::vector<int>>{SizeofAddressMap, std::vector<int>(SizeofDataMap, -1)};
      OSTATRDataCache = std::vector<std::vector<int>>{SizeofAddressMap, std::vector<int>(SizeofDataMap, -1)};
      RSTATRDataCache = std::vector<std::vector<int>>{SizeofAddressMap, std::vector<int>(SizeofDataMap, -1)};
    }
  } EventsFiler;
}; // namespace Osdp

//-------------------------------------------------------------------------------------------------
class Writer : protected virtual Base
{
public:
  Writer()
  {
    MqttSubscribes();
    Mqtt.OnMessageCallback =
        std::bind(&Writer::MqttOnMessageCallback, this, std::placeholders::_1, std::placeholders::_2);
    Mqtt.OnConnectCallback = std::bind(&Writer::MqttSubscribes, this);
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
    if (!ExternalWriterCallback)
      return;

    /* Pause a current action if we have an incoming non-polling packet
     */
    if (Actions.Paused = packet.CMND() != static_cast<unsigned char>(CmdType::POLL))
      return ExternalWriterCallback(packet);

    /* Send the own command or the incoming packet
     */
    if (Actions.IncompleteCounter ||
        packet.CMND() == static_cast<unsigned char>(CmdType::POLL) && PollReqWatcher.Check(packet.Header().ADDR, 1))
    {
      std::lock_guard<std::mutex> lk(Actions.Mutex);
      if (!Actions.List.empty())
      {
        Packet& outPacket = Actions.List.front();
        if (Message(ml::debug, Actions.IncompleteCounter ? "Resend last command: " : "Send new command: "))
        {
          outPacket.print();
        }
        PollReqWatcher.Reset(packet.Header().ADDR);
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

protected:
  void MqttOnMessageCallback(const std::string& topic, const Json::Value& message)
  {
    Message(ml::trace, ">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
    if (topic == CommandsTopic)
    {
      try
      {
        std::string devAddr = message["device_addr"].asString();
        std::string subAddr = message["subdev_addr"].asString();
        std::string type = message["type"].asString();

        int res = GetDeviceAddressByString(devAddr);
        if (res < 0)
        {
          return;
        }

        unsigned int iAddr = res;
        if (iAddr > 0x7E)
        {
          Message(ml::warning, "Invalid device address [%u]", iAddr);
          return;
        }

        if (0 == subAddr.find("/reader/"))
        {
          char readerNum = std::stoi(subAddr.substr(strlen("/reader/")));

          if (type == "GREEN LED ON")
          {
            char ledNum = 0;
            Packet newPacket;
            newPacket.Header().ADDR = iAddr;
            newPacket.Header().CTRL.CRC = 1;
            newPacket += {static_cast<unsigned char>(CmdType::LED)};
            newPacket += {readerNum, ledNum};
            newPacket += {0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00};
            newPacket += {0x01, 0x01, 0x01, 0x02, 0x02};
            newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

            std::lock_guard<std::mutex> lk(Actions.Mutex);
            Actions.List.push_back(newPacket);
          }
          else if (type == "RED LED ON")
          {
            char ledNum = 0;
            Packet newPacket;
            newPacket.Header().ADDR = iAddr;
            newPacket.Header().CTRL.CRC = 1;
            newPacket += {static_cast<unsigned char>(CmdType::LED)};
            newPacket += {readerNum, ledNum};
            newPacket += {0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00};
            newPacket += {0x01, 0x01, 0x01, 0x01, 0x01};
            newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

            std::lock_guard<std::mutex> lk(Actions.Mutex);
            Actions.List.push_back(newPacket);
          }
          else if (type == "BUZZER ON")
          {
            char toneCode = 2;
            char onTime = message["data"]["on_time"].asInt();
            char offTime = message["data"]["off_time"].asInt();
            char count = message["data"]["count"].asInt();
            Packet newPacket;
            newPacket.Header().ADDR = iAddr;
            newPacket.Header().CTRL.CRC = 1;
            newPacket += {static_cast<unsigned char>(CmdType::BUZ)};
            newPacket += {readerNum, toneCode};
            newPacket += {onTime, offTime, count};
            newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

            std::lock_guard<std::mutex> lk(Actions.Mutex);
            Actions.List.push_back(newPacket);
          }
          else
          {
            Message(ml::debug, "Temporary unsupported command type [%s]\n", type.c_str());
          }
        }
        else if (0 == subAddr.find("/output/"))
        {
          char outNum = std::stoi(subAddr.substr(strlen("/output/")));

          if (type == "OPEN")
          {
            Packet newPacket;
            newPacket.Header().ADDR = iAddr;
            newPacket.Header().CTRL.CRC = 1;
            newPacket += {static_cast<unsigned char>(CmdType::OUT)};
            newPacket += {outNum, 0x02, 0x00, 0x00};
            newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

            std::lock_guard<std::mutex> lk(Actions.Mutex);
            Actions.List.push_back(newPacket);
          }
          else if (type == "CLOSE")
          {
            Packet newPacket;
            newPacket.Header().ADDR = iAddr;
            newPacket.Header().CTRL.CRC = 1;
            newPacket += {static_cast<unsigned char>(CmdType::OUT)};
            newPacket += {outNum, 0x01, 0x00, 0x00};
            newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

            std::lock_guard<std::mutex> lk(Actions.Mutex);
            Actions.List.push_back(newPacket);
          }
          else
          {
            Message(ml::debug, "Temporary unsupported command type [%s]\n", type.c_str());
          }
        }
        else
        {
          Message(ml::debug, "Temporary unsupported subAddr [%s]\n", subAddr.c_str());
        }
      }
      catch (std::exception& e)
      {
        Message(ml::error, "excp: %s\n", e.what());
      }
    }
  }

  void MqttSubscribes()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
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
} // namespace Application
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
