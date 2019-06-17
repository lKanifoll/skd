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
#include "runtime/task_config.h"
#include "vendors.h"
#include "wiegand.h"

#include <jsoncpp/json/json.h>

#include <list>
#include <mutex>
#include <string>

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
  MqttClient Mqtt{GetUuid(), true};
  std::string EventsTopic = std::string("/") + RootEntry::Instance()->Settings().MachineId + "/events/hardware";
  std::string CommandsTopic = std::string("/") + RootEntry::Instance()->Settings().MachineId + "/commands/hardware";
  std::string DeviceSearchEventsTopic =
      std::string("/") + RootEntry::Instance()->Settings().MachineId + "/device_search/events";

  Vendors::OsdpIdParser OsdpIdParser{RootEntry::Instance()->Settings().VendorsConfigFile};

  struct
  {
    std::list<Packet> List;
    std::mutex Mutex;
    size_t LastActionCounter;
  } OutputPackets = {};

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
      std::lock_guard<std::mutex> lk(OutputPackets.Mutex);
      if (OutputPackets.LastActionCounter)
      {
        if (!IsValidAnswer(packet))
        {
          Message(ml::warning, "Last command execution failed\n");
          const Packet& LastSendPacket = OutputPackets.List.front();
          if (OutputPackets.LastActionCounter > LastSendPacket.CtrlPrms().RetryCounter)
          {
            Message(ml::warning, "Too many retries. Delete the command\n");
            OutputPackets.LastActionCounter = 0;
            OutputPackets.List.pop_front();
          }
        }
        else
        {
          Message(ml::debug, "Last command execution complete\n");
          OutputPackets.LastActionCounter = 0;
          OutputPackets.List.pop_front();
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
          newEvent["subdev_addr"] = std::string("/reader/") + std::to_string(readerNumber);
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
        Mqtt.publish(nullptr, EventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 2 /*QoS*/);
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
      newEvent["device"]["address"] = MakeDeviceAddressString(packet.Header().ADDR);
      newEvent["device"]["vendor"] = devDesc["vendor"];
      newEvent["device"]["subdevices"] = devDesc["subdevices"];

      const std::string NewMqttEvent = newEvent.toStyledString();
      if (NewMqttEvent.size())
      {
        Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
        Mqtt.publish(nullptr, DeviceSearchEventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 2 /*QoS*/);
      }
    }
    break;
    case RepType::LSTATR:
    {
      if (Message(ml::info, "[%hhu] Local Status Report: ", packet.Header().ADDR))
        packet.print();

      auto SendStatusEvent = [&](const std::string& subdev, const std::string& status,
                                 const std::string& description = "") {
        Json::Value newEvent;
        newEvent["type"] = "STATUS";
        newEvent["device"]["address"] = MakeDeviceAddressString(packet.Header().ADDR);
        newEvent["subdev_addr"] = subdev;
        newEvent["status"] = status;
        newEvent["description"] = description;

        const std::string NewMqttEvent = newEvent.toStyledString();
        if (NewMqttEvent.size())
        {
          Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
          Mqtt.publish(nullptr, DeviceSearchEventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 2 /*QoS*/);
        }
      };

      { /*Tamper status*/
        const std::string subdev = "/OSDP/LSTATR/Tamper";
        if (0 == DATA[0])
          SendStatusEvent(subdev, "OK");
        else if (1 == DATA[0])
          SendStatusEvent(subdev, "ERROR", "Tamper is detected");
        else
          SendStatusEvent(subdev, "ERROR", "Invalid status");
      }

      { /*Power status*/
        const std::string subdev = "/OSDP/LSTATR/Power";
        if (0 == DATA[1])
          SendStatusEvent(subdev, "OK");
        else if (1 == DATA[1])
          SendStatusEvent(subdev, "ERROR", "Power failure is detected");
        else
          SendStatusEvent(subdev, "ERROR", "Invalid status");
      }
    }
    break;
    case RepType::ISTATR:
    {
      if (Message(ml::info, "[%hhu] Input Status Report: ", packet.Header().ADDR))
        packet.print();

      auto SendStatusEvent = [&](const std::string& subdev, const std::string& status,
                                 const std::string& description = "") {
        Json::Value newEvent;
        newEvent["type"] = "STATUS";
        newEvent["device"]["address"] = MakeDeviceAddressString(packet.Header().ADDR);
        newEvent["subdev_addr"] = subdev;
        newEvent["status"] = status;
        newEvent["description"] = description;

        const std::string NewMqttEvent = newEvent.toStyledString();
        if (NewMqttEvent.size())
        {
          Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
          Mqtt.publish(nullptr, DeviceSearchEventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 2 /*QoS*/);
        }
      };

      for (size_t i = 0; i < packet.SizeofDATA(); i++)
      {
        const std::string subdev = std::string("/OSDP/ISTATR/") + std::to_string(i);
        if (0 == DATA[i])
          SendStatusEvent(subdev, "OK", "Input is inactive");
        else if (1 == DATA[i])
          SendStatusEvent(subdev, "OK", "Input is active");
        else
          SendStatusEvent(subdev, "ERROR", "Invalid status");
      }
    }
    break;
    case RepType::OSTATR:
    {
      if (Message(ml::info, "[%hhu] Output Status Report: ", packet.Header().ADDR))
        packet.print();

      auto SendStatusEvent = [&](const std::string& subdev, const std::string& status,
                                 const std::string& description = "") {
        Json::Value newEvent;
        newEvent["type"] = "STATUS";
        newEvent["device"]["address"] = MakeDeviceAddressString(packet.Header().ADDR);
        newEvent["subdev_addr"] = subdev;
        newEvent["status"] = status;
        newEvent["description"] = description;

        const std::string NewMqttEvent = newEvent.toStyledString();
        if (NewMqttEvent.size())
        {
          Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
          Mqtt.publish(nullptr, DeviceSearchEventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 2 /*QoS*/);
        }
      };

      for (size_t i = 0; i < packet.SizeofDATA(); i++)
      {
        const std::string subdev = std::string("/OSDP/OSTATR/") + std::to_string(i);
        if (0 == DATA[i])
          SendStatusEvent(subdev, "OK", "Output is inactive");
        else if (1 == DATA[i])
          SendStatusEvent(subdev, "OK", "Output is active");
        else
          SendStatusEvent(subdev, "ERROR", "Invalid status");
      }
    }
    break;
    case RepType::RSTATR:
    {
      if (Message(ml::info, "[%hhu] Reader Status Report: ", packet.Header().ADDR))
        packet.print();

      auto SendStatusEvent = [&](const std::string& subdev, const std::string& status,
                                 const std::string& description = "") {
        Json::Value newEvent;
        newEvent["type"] = "STATUS";
        newEvent["device"]["address"] = MakeDeviceAddressString(packet.Header().ADDR);
        newEvent["subdev_addr"] = subdev;
        newEvent["status"] = status;
        newEvent["description"] = description;

        const std::string NewMqttEvent = newEvent.toStyledString();
        if (NewMqttEvent.size())
        {
          Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
          Mqtt.publish(nullptr, DeviceSearchEventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 2 /*QoS*/);
        }
      };

      for (size_t i = 0; i < packet.SizeofDATA(); i++)
      {
        const std::string subdev = std::string("/OSDP/RSTATR/") + std::to_string(i);
        if (0 == DATA[i])
          SendStatusEvent(subdev, "OK");
        else if (1 == DATA[i])
          SendStatusEvent(subdev, "OK", "Not connected");
        else if (2 == DATA[i])
          SendStatusEvent(subdev, "ERROR", "Tamper is detected");
        else
          SendStatusEvent(subdev, "ERROR", "Invalid status");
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

  std::string MakeDeviceAddressString(int addr)
  {
    return std::string("/") + std::to_string(RootEntry::Instance()->Settings().ChannelId) + std::string("/") +
           std::to_string(addr);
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

    /* Send the own command or the incoming packet
     */
    if (OutputPackets.LastActionCounter ||
        packet.CMND() == static_cast<unsigned char>(CmdType::POLL) && PollReqWatcher.Check(packet.Header().ADDR, 1))
    {
      std::lock_guard<std::mutex> lk(OutputPackets.Mutex);
      if (!OutputPackets.List.empty())
      {
        Packet& outPacket = OutputPackets.List.front();
        if (Message(ml::debug, OutputPackets.LastActionCounter ? "Resend last command: " : "Send new command: "))
        {
          outPacket.print();
        }
        PollReqWatcher.Reset(packet.Header().ADDR);
        OutputPackets.LastActionCounter++;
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

            std::lock_guard<std::mutex> lk(OutputPackets.Mutex);
            OutputPackets.List.push_back(newPacket);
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

            std::lock_guard<std::mutex> lk(OutputPackets.Mutex);
            OutputPackets.List.push_back(newPacket);
          }
          else
          {
            Message(ml::debug, "Temporary unsupported command type [%s]\n", type.c_str());
          }
        }
        else if (0 == subAddr.find("/lock/"))
        {
          char outNum = std::stoi(subAddr.substr(strlen("/lock/")));

          if (type == "OPEN")
          {
            Packet newPacket;
            newPacket.Header().ADDR = iAddr;
            newPacket.Header().CTRL.CRC = 1;
            newPacket += {static_cast<unsigned char>(CmdType::OUT)};
            newPacket += {outNum, 0x02, 0x00, 0x00};
            newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

            std::lock_guard<std::mutex> lk(OutputPackets.Mutex);
            OutputPackets.List.push_back(newPacket);
          }
          else if (type == "CLOSE")
          {
            Packet newPacket;
            newPacket.Header().ADDR = iAddr;
            newPacket.Header().CTRL.CRC = 1;
            newPacket += {static_cast<unsigned char>(CmdType::OUT)};
            newPacket += {outNum, 0x01, 0x00, 0x00};
            newPacket.CtrlPrms().RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

            std::lock_guard<std::mutex> lk(OutputPackets.Mutex);
            OutputPackets.List.push_back(newPacket);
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
        Message(ml::error, "Error: %s\n", e.what());
      }
    }
  }

  void MqttOnConnectCallback()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
  }

  int GetDeviceAddressByString(const std::string& addr)
  {
    try
    {
      const std::string prefix =
          std::string("/") + std::to_string(RootEntry::Instance()->Settings().ChannelId) + std::string("/");
      if (0 == addr.find(prefix))
      {
        return std::stoi(addr.substr(prefix.size()));
      }
    }
    catch (std::exception&)
    {
      ;
    }
    return -1;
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
