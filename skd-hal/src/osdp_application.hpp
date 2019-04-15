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
#include "wiegand.h"

#include <iomanip>
#include <list>
#include <mutex>
#include <sstream>
#include <string>

#include <cinttypes>
#include <cstring>

//-------------------------------------------------------------------------------------------------
#define PDEBUG printf

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Application
{
//-------------------------------------------------------------------------------------------------
class Base
{
public:
  Base()
  {
    Mqtt.connect_async("127.0.0.1");
    Mqtt.loop_start();
  };
  virtual ~Base()
  {
    Mqtt.loop_stop(true);
  };

protected:
  MqttClient Mqtt{GetUuid()};
  std::string EventsTopic = std::string("/") + RootEntry::Instance()->Settings().MachineId + "/events/hardware";
  std::string CommandsTopic = std::string("/") + RootEntry::Instance()->Settings().MachineId + "/commands/hardware";
  std::string DeviceSearchEventsTopic =
      std::string("/") + RootEntry::Instance()->Settings().MachineId + "/device_search/events";

  struct
  {
    std::list<Packet> List;
    std::mutex Mutex;
    size_t LastSendCommandRetriesCnt;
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
    if (1)
    {
      std::lock_guard<std::mutex> lk(OutputPackets.Mutex);
      if (OutputPackets.LastSendCommandRetriesCnt)
      {
        if (!packet)
        {
          PDEBUG("Last command execution failed\n");
          const Packet& LastSendPacket = OutputPackets.List.front();
          if (OutputPackets.LastSendCommandRetriesCnt > LastSendPacket.CtrlPrms().RetryCounter)
          {
            PDEBUG("Too many retries. Delete the command\n");
            OutputPackets.LastSendCommandRetriesCnt = 0;
            OutputPackets.List.pop_front();
          }
        }
        else
        {
          PDEBUG("Last command execution complete\n");
          OutputPackets.LastSendCommandRetriesCnt = 0;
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
    case RepType::RAW:
    {
      std::string NewMqttEvent;

      const uint8_t readerNumber = DATA[0];
      const uint8_t formatCode = DATA[1];
      const uint16_t bitCount = DATA[2] | (DATA[3] << 8);
      const uint8_t* cardData = &DATA[4];

      if (formatCode == 0x01)
      {
        auto CardReadEvt = [&](uint64_t cardCode) {
          PDEBUG("cardCode: %" PRIu64 " [%" PRIX64 "]\n", cardCode, cardCode);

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
          PDEBUG("Temporary unsupported bitCount [%hu]\n", bitCount);
        }
      }
      else
      {
        PDEBUG("Temporary unsupported formatCode [%02X]\n", formatCode);
      }

      if (NewMqttEvent.size())
      {
        PDEBUG("Send event: %s\n", NewMqttEvent.c_str());
        Mqtt.publish(nullptr, EventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str());
      }
    }
    break;
    case RepType::PDID:
    {
      packet.print();
      std::string NewMqttEvent;

      Json::Value newEvent;
      newEvent["timestamp"] = std::to_string(GetTimestampMs());
      newEvent["type"] = "FOUND";
      newEvent["device"]["address"] = MakeDeviceAddressString(packet.Header().ADDR);
      newEvent["device"]["vendor"] = MakeDeviceVendorString(&DATA[0]);
      newEvent["subdevices"] = Json::Value(Json::arrayValue);

      NewMqttEvent = newEvent.toStyledString();

      if (NewMqttEvent.size())
      {
        PDEBUG("Send event: %s\n", NewMqttEvent.c_str());
        Mqtt.publish(nullptr, DeviceSearchEventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str());
      }
    }
    break;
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

  std::string MakeDeviceAddressString(int addr)
  {
    return std::string("/") + std::to_string(RootEntry::Instance()->Settings().ChannelId) + std::string("/") +
           std::to_string(addr);
  }

  std::string MakeDeviceVendorString(const unsigned char* osdp_PDID)
  {
    const uint8_t* vendorCode = &osdp_PDID[0];
    const uint8_t modelNumber = osdp_PDID[3];
    const uint8_t version = osdp_PDID[4];
    const uint32_t SerialNumber = osdp_PDID[5] | (osdp_PDID[6] << 8) | (osdp_PDID[7] << 16) | (osdp_PDID[8] << 24);
    const uint8_t fwMajor = osdp_PDID[9];
    const uint8_t fwMinor = osdp_PDID[10];
    const uint8_t fwBuild = osdp_PDID[11];

    std::stringstream ss;
    ss << "Undefined vendor";
    ss << " (" << std::hex << std::uppercase;
    ss << std::setw(2) << std::setfill('0') << +vendorCode[0] << ":";
    ss << std::setw(2) << std::setfill('0') << +vendorCode[1] << ":";
    ss << std::setw(2) << std::setfill('0') << +vendorCode[2] << ".";
    ss << std::dec << std::nouppercase << +modelNumber << "." << +version << ") ";
    ss << " s/n:" << SerialNumber << " ver:" << +fwMajor << "." << +fwMinor << "." << +fwBuild;

    return ss.str();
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
  };

  void WriteData(Packet& packet)
  {
    if (!packet)
      return;

    if (packet.CMND() == static_cast<unsigned char>(CmdType::POLL))
    {
      std::lock_guard<std::mutex> lk(OutputPackets.Mutex);
      if (!OutputPackets.List.empty())
      {
        if (ExternalWriterCallback)
        {
          Packet& outPacket = OutputPackets.List.front();
#ifdef PDEBUG
          PDEBUG(OutputPackets.LastSendCommandRetriesCnt ? "Resend last command: " : "Send new command: ");
          outPacket.print();
#endif
          OutputPackets.LastSendCommandRetriesCnt++;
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
          PDEBUG("Invalid device address [%u]", iAddr);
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
            PDEBUG("Temporary unsupported command type [%s]\n", type.c_str());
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
            PDEBUG("Temporary unsupported command type [%s]\n", type.c_str());
          }
        }
        else
        {
          PDEBUG("Temporary unsupported subAddr [%s]\n", subAddr.c_str());
        }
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
