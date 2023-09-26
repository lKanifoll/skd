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
#include "common/license.h"
#include "common/locale.hpp"
#include "common/task_config.h"
#include "vendors.h"
#include "wiegand.h"

#include <jsoncpp/json/json.h>

#include <algorithm>
#include <list>
#include <map>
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
  Mqtt::Client Mqtt{"AppBase:" + GetUuid(), true};
  std::string EventsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/events/hardware";
  std::string CommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/commands/hardware";
  std::string DeviceSearchEventsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/device_search/events";
  std::string LicenseTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/licence";
  std::string ConfigSetTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/set";

  Vendors::OsdpIdParser OsdpIdParser{RootEntry::Instance()->Settings().VendorsConfigFile};

  struct
  {
    std::list<Packet> List;
    std::mutex Mutex;
    size_t IncompleteCounter;
    bool Paused;

    void FlushList(int address)
    {
      const int maxDeviceCommandsQueueSize = 32;
      auto listSize = List.size();
      if (listSize > maxDeviceCommandsQueueSize)
      {
        int commandCtr = 0;
        List.remove_if([address, maxDeviceCommandsQueueSize, &commandCtr](const Packet& packet) {
          if (packet.Header().ADDR == address)
          {
            return ++commandCtr > maxDeviceCommandsQueueSize;
          }
          return false;
        });
        auto freeSize = listSize - List.size();
        if (freeSize > 0)
        {
          Message(ml::warning, "Flush %zu commands for device %d\n", freeSize, address);
        }
      }
    }
  } Actions = {};

  struct
  {
    std::map<size_t, Packet> OsdpId;
  } Cache;

  struct
  {
    std::string LastChecked;
    uint64_t LastCheckedTime = GetTickCountMs();
    const uint64_t CheckingIntervalMs = 600000;
    bool IsCorrupted = false;
    bool IsChecked = false;
  } License;

  InputLineEnumerator InputLinesConfiguration;

private:
  __disallow_copy_and_move(Base);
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
      std::lock_guard<std::mutex> lk(Actions.Mutex);
      if (!Actions.Paused && Actions.IncompleteCounter)
      {
        const Packet& LastSentPacket = Actions.List.front();
        if (!IsValidReply(packet, LastSentPacket))
        {
          Message(ml::info, "Last command execution failed\n");
          if (Actions.IncompleteCounter > LastSentPacket.CtrlPrms().Out.RetryCounter)
          {
            int address = LastSentPacket.Header().ADDR;
            if (LastSentPacket.CtrlPrms().Out.RetryCounter)
            {
              Message(ml::info, "Too many retries. Delete the command for device %d\n", address);
            }
            Actions.IncompleteCounter = 0;
            Actions.List.pop_front();

            Actions.FlushList(address);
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

    if (!packet)
      return ExternalParserCallback(std::move(packet));

    if (License.IsCorrupted)
      return ExternalParserCallback(std::move(packet));

    if (!License.IsChecked)
    {
      if (GetTickCountMs() - License.LastCheckedTime > License.CheckingIntervalMs)
      {
        License.IsCorrupted = true;
        License.IsChecked = true;
        Message(ml::error, "License is corrupted\n");
      }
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

      std::string binaryCardCode = Wiegand::_to_string::GetFullCode(cardData, bitCount, "bin");

      auto CardReadEvt = [&](const std::string cardCode) {
        Message(ml::debug, "cardCode: %s\n", cardCode.c_str());

        Json::Value newEvent;
        newEvent["timestamp"] = Json::Value::UInt64(GetTimestampMs());
        newEvent["type"] = "CARD READ";
        newEvent["data"] = cardCode;
        newEvent["binary_data"] = binaryCardCode;
        newEvent["device_addr"] = MakeDeviceAddressString(packet.Header().ADDR);
        newEvent["subdev_addr"] = "/reader/" + std::to_string(readerNumber);
        newEvent["subdev_type"] = "reader";
        return newEvent.toStyledString();
      };

      if (formatCode == 0x00)
      {
        NewMqttEvent = CardReadEvt(Wiegand::_to_string::GetFullCode(cardData, bitCount));
      }
      else if (formatCode == 0x01)
      {
        switch (bitCount)
        {
        case 26:
          NewMqttEvent = CardReadEvt(std::to_string(Wiegand::_26bit::GetFullCode(cardData)));
          break;
        case 33:
          NewMqttEvent = CardReadEvt(std::to_string(Wiegand::_33bit::GetFullCode(cardData)));
          break;
        case 34:
          NewMqttEvent = CardReadEvt(std::to_string(Wiegand::_34bit::GetFullCode(cardData)));
          break;
        case 35:
          NewMqttEvent = CardReadEvt(std::to_string(Wiegand::_35bit::GetFullCode(cardData)));
          break;
        case 36:
          NewMqttEvent = CardReadEvt(std::to_string(Wiegand::_36bit::GetFullCode(cardData)));
          break;
        case 37:
          NewMqttEvent = CardReadEvt(std::to_string(Wiegand::_37bit::GetFullCode(cardData)));
          break;
        case 44:
          NewMqttEvent = CardReadEvt(std::to_string(Wiegand::_44bit::GetFullCode(cardData)));
          break;          
        case 48:
          NewMqttEvent = CardReadEvt(std::to_string(Wiegand::_48bit::GetFullCode(cardData)));
          break;          
        case 56:
          NewMqttEvent = CardReadEvt(std::to_string(Wiegand::_56bit::GetFullCode(cardData)));
          break;
        default:
          if ((bitCount >= 24) && (0 == bitCount % 8))
          {
            NewMqttEvent = CardReadEvt(Wiegand::_to_string::GetFullCode(cardData, bitCount));
          }
          else if ((bitCount >= 24) && (2 == bitCount % 8))
          {
            NewMqttEvent = CardReadEvt(Wiegand::_to_string::GetFullCodeWithoutBoundaryBits(cardData, bitCount));
          }
          else
          {
            NewMqttEvent = CardReadEvt("[" + Wiegand::_to_string::GetFullCode(cardData, bitCount, "hex") + "]x" +
                                       std::to_string(bitCount));
          }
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
    case RepType::KEYPPAD:
    {
      if (Message(ml::info, "[%hhu] Keypad Data Report, Raw Bit Array: ", packet.Header().ADDR))
        packet.print();

      const uint8_t readerNumber = DATA[0];
      const uint8_t keyCount = DATA[1];
      const char* keyData = reinterpret_cast<const char*>(&DATA[2]);

      std::string keyCode;
      for (int i = 0; i < keyCount; i++)
      {
        switch (keyData[i])
        {
        case 0x7F:
          keyCode += "*";
          break;
        case 0x0D:
          keyCode += "#";
          break;
        default:
          keyCode += keyData[i];
          break;
        }
      }
      Message(ml::debug, "keyCode: %s\n", keyCode.c_str());

      if (!keyCode.empty())
      {
        Json::Value newEvent;
        newEvent["timestamp"] = Json::Value::UInt64(GetTimestampMs());
        newEvent["type"] = "KEY PRESSED";
        newEvent["data"] = keyCode;
        newEvent["device_addr"] = MakeDeviceAddressString(packet.Header().ADDR);
        newEvent["subdev_addr"] = "/reader/" + std::to_string(readerNumber);
        newEvent["subdev_type"] = "reader";

        std::string NewMqttEvent = newEvent.toStyledString();
        if (NewMqttEvent.size())
        {
          Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
          Mqtt.publish(nullptr, EventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
        }
      }
    }
    break;
    case RepType::PDID:
    {
      if (Message(ml::info, "[%hhu] Device Identification Report: ", packet.Header().ADDR))
        packet.print();

      Json::Value devDesc = OsdpIdParser.MakeDeviceDescription(&DATA[0]);
      SendIdEvent(packet.Header().ADDR, devDesc);

      Cache.OsdpId[packet.Header().ADDR] = packet;
    }
    break;
    case RepType::PDCAP:
    {
      if (Message(ml::info, "[%hhu] Device Capabilities Report: ", packet.Header().ADDR))
        packet.print();

      Packet osdpIdPacket = Cache.OsdpId[packet.Header().ADDR];
      if (!osdpIdPacket)
        osdpIdPacket += {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0}; // nulled device description
      Cache.OsdpId.erase(packet.Header().ADDR);

      auto CAP_DATA = DATA;
      auto CAP_SIZE = packet.SizeofDATA();
      auto ID_DATA = osdpIdPacket.DATA();

      Json::Value devDesc = OsdpIdParser.CompleteDeviceDescription(&ID_DATA[0], &CAP_DATA[0], CAP_SIZE);
      SendIdEvent(packet.Header().ADDR, devDesc);
    }
    break;
    case RepType::LSTATR:
    {
      if (Message(ml::info, "[%hhu] Local Status Report: ", packet.Header().ADDR))
        packet.print();

      if (InternalProxyAddress != packet.Header().ADDR)
      {
        const std::string subdev = "/tamper";
        if (0 == DATA[0])
        {
          SendStatusEvent(packet.Header().ADDR, subdev, "OK");
        }
        else if (1 == DATA[0])
        {
          SendStatusEvent(packet.Header().ADDR, subdev, "ERROR", "Tamper is detected"_locale);
        }
      }

      if (0)
      {
        const std::string subdev = "/power";
        if (0 == DATA[1])
        {
          SendStatusEvent(packet.Header().ADDR, subdev, "OK");
        }
        else if (1 == DATA[1])
        {
          SendStatusEvent(packet.Header().ADDR, subdev, "ERROR", "Power failure is detected"_locale);
        }
      }
    }
    break;
    case RepType::ISTATR:
    {
      if (Message(ml::info, "[%hhu] Input Status Report: ", packet.Header().ADDR))
        packet.print();

      auto SendInputEvent = [&](const std::string& subdev, bool state, const std::string& error = "") {
        Json::Value newEvent;
        newEvent["timestamp"] = Json::Value::UInt64(GetTimestampMs());
        newEvent["type"] = "DISCRETE INPUT EVENT";
        newEvent["device_addr"] = MakeDeviceAddressString(packet.Header().ADDR);
        newEvent["subdev_addr"] = subdev;
        newEvent["subdev_type"] = "input";
        newEvent["data"]["state"] = state;
        newEvent["data"]["error"] = error;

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

        const std::string subdev = "/input/" + std::to_string(i);
        const auto lineControlEnabled =
            InputLinesConfiguration.CheckLineControlMode(MakeDeviceAddressString(packet.Header().ADDR) + subdev);

        if (0 == DATA[i])
        {
          SendStatusEvent(packet.Header().ADDR, subdev, "OK");
          SendInputEvent(subdev, false);
        }
        else if (1 == DATA[i])
        {
          SendStatusEvent(packet.Header().ADDR, subdev, "OK");
          SendInputEvent(subdev, true);
        }
        else if (2 == DATA[i])
        {
          SendStatusEvent(packet.Header().ADDR, subdev, lineControlEnabled ? "ERROR" : "OK",
                          lineControlEnabled ? "Short Circuit"_locale : "");
          SendInputEvent(subdev, true, lineControlEnabled ? "SHORT CIRCUIT" : "");
        }
        else if (3 == DATA[i])
        {
          SendStatusEvent(packet.Header().ADDR, subdev, lineControlEnabled ? "ERROR" : "OK",
                          lineControlEnabled ? "Line Break"_locale : "");
          SendInputEvent(subdev, false, lineControlEnabled ? "LINE BREAK" : "");
        }
        else
        {
          SendStatusEvent(packet.Header().ADDR, subdev, "ERROR", "Unknown state"_locale);
        }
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
    case RepType::NAK:
    case RepType::MFGREP:
    case RepType::COM:
    {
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
    newEvent["timestamp"] = Json::Value::UInt64(GetTimestampMs());

    const std::string NewMqttEvent = newEvent.toStyledString();
    if (NewMqttEvent.size())
    {
      Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
      Mqtt.publish(nullptr, EventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
    }
  };

void SendIdEvent(int addr, const Json::Value& devDesc)
{
  Json::Value newEvent;
  newEvent["timestamp"] = Json::Value::UInt64(GetTimestampMs());
  newEvent["type"] = "FOUND";
  newEvent["device"]["baudrate"] = static_cast<int>(RootEntry::Instance()->UserData.CurrOsdpBusBaudrate);
  newEvent["device"]["address"] = MakeDeviceAddressString(addr);
  newEvent["device"]["model"] = devDesc["model"];
  newEvent["device"]["version"] = devDesc["version"];
  newEvent["device"]["vendor"] = devDesc["vendor"]["string"];
  newEvent["device"]["vendor_name"] = devDesc["vendor"]["name"];
  newEvent["device"]["model_name"] = devDesc["vendor"]["model"];
  newEvent["device"]["serial_num"] = devDesc["vendor"]["sn"];
  newEvent["device"]["sw_ver"] = devDesc["vendor"]["sw"];
  newEvent["device"]["oui_code"] = devDesc["vendor"]["oui"];
  newEvent["device"]["hw_uuid"] = devDesc["hw_uuid"];
  newEvent["device"]["subdevices"] = devDesc["subdevices"];
  newEvent["device"]["dynamic_addr"] = devDesc["dynamic_addr"];
  newEvent["device"]["type"] = devDesc["type"];

  const std::string NewMqttEvent = newEvent.toStyledString();
  if (NewMqttEvent.size())
  {
    Json::Value newEvent;
    newEvent["timestamp"] = Json::Value::UInt64(GetTimestampMs());
    newEvent["type"] = "FOUND";
    newEvent["device"]["baudrate"] = static_cast<int>(RootEntry::Instance()->UserData.CurrOsdpBusBaudrate);
    newEvent["device"]["address"] = MakeDeviceAddressString(addr);
    newEvent["device"]["vendor"] = devDesc["vendor"]["string"];
    newEvent["device"]["vendor_name"] = devDesc["vendor"]["name"];
    newEvent["device"]["model_name"] = devDesc["vendor"]["model"];
    newEvent["device"]["serial_num"] = devDesc["vendor"]["sn"];
    newEvent["device"]["sw_ver"] = devDesc["vendor"]["sw"];
    newEvent["device"]["oui_code"] = devDesc["vendor"]["oui"];
    newEvent["device"]["hw_uuid"] = devDesc["hw_uuid"];
    newEvent["device"]["subdevices"] = devDesc["subdevices"];

    const std::string NewMqttEvent = newEvent.toStyledString();
    if (NewMqttEvent.size())
    {
      Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
      Mqtt.publish(nullptr, DeviceSearchEventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
    }
  }

private:
  __disallow_copy_and_move(Reader);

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
};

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
    Mqtt.unsubscribe(nullptr, LicenseTopic.c_str());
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
    Actions.Paused = packet.CMND() != static_cast<unsigned char>(CmdType::POLL);
    Actions.Paused |= packet.CtrlPrms().Out.Force;
    if (Actions.Paused)
      return ExternalWriterCallback(packet);

    /* Send the own command or the incoming packet
     */
    if (Actions.IncompleteCounter || PollReqWatcher.Check(packet.Header().ADDR, 1))
    {
      std::lock_guard<std::mutex> lk(Actions.Mutex);
      if (!Actions.List.empty())
      {
        Packet outPacket = Actions.List.front();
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

protected:
  void MqttOnMessageCallback(const std::string& topic, const Json::Value& message)
  {
    Message(ml::trace, ">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
    if (topic == CommandsTopic)
    {
      if (License.IsCorrupted)
      {
        return;
      }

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
            newPacket.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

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
            newPacket.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

            std::lock_guard<std::mutex> lk(Actions.Mutex);
            Actions.List.push_back(newPacket);
          }
          else if (type == "LED CONTROL")
          {
            auto ColorCode = [](const Json::Value& jval) -> int {
              if (jval.isString())
              {
                std::string scode = jval.asString();
                std::transform(scode.begin(), scode.end(), scode.begin(),
                               [](unsigned char c) { return std::tolower(c); });
                return scode == "red" ? 1 : scode == "green" ? 2 : scode == "amber" ? 3 : scode == "blue" ? 4 : 0;
              }
              return jval.asInt();
            };

            auto OsdpTime = [](int ms) { return (ms + 99) / 100; };

            char ledNum = message["data"]["led_num"].asInt();
            char permOnTime = OsdpTime(message["data"]["permanent"]["on_time"].asInt());
            char permOffTime = OsdpTime(message["data"]["permanent"]["off_time"].asInt());
            char permOnColor = ColorCode(message["data"]["permanent"]["on_color"]);
            char permOffColor = ColorCode(message["data"]["permanent"]["off_color"]);

            char tempOnTime = OsdpTime(message["data"]["temporary"]["on_time"].asInt());
            char tempOffTime = OsdpTime(message["data"]["temporary"]["off_time"].asInt());
            char tempOnColor = ColorCode(message["data"]["temporary"]["on_color"]);
            char tempOffColor = ColorCode(message["data"]["temporary"]["off_color"]);
            uint16_t tempTime = OsdpTime(message["data"]["temporary"]["time"].asInt());

            char* tempTimeB = reinterpret_cast<char*>(&tempTime);

            char permControlCode = message["data"]["permanent"].isNull() ? 0 : 1;
            char tempControlCode = message["data"]["temporary"].isNull() ? 0 : tempTime ? 2 : 1;

            Packet newPacket;
            newPacket.Header().ADDR = iAddr;
            newPacket.Header().CTRL.CRC = 1;
            newPacket += {static_cast<unsigned char>(CmdType::LED)};
            newPacket += {readerNum, ledNum};
            newPacket +=
                {tempControlCode, tempOnTime, tempOffTime, tempOnColor, tempOffColor, tempTimeB[0], tempTimeB[1]};
            newPacket += {permControlCode, permOnTime, permOffTime, permOnColor, permOffColor};
            newPacket.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

            std::lock_guard<std::mutex> lk(Actions.Mutex);
            Actions.List.push_back(newPacket);
          }
          else if (type == "BUZZER CONTROL")
          {
            auto OsdpTime = [](int ms) { return (ms + 99) / 100; };

            char toneCode = message["data"]["tone"].isNull() ? 2 : message["data"]["tone"].asInt();
            char onTime = OsdpTime(message["data"]["on_time"].asInt());
            char offTime = OsdpTime(message["data"]["off_time"].asInt());
            char count = message["data"]["count"].asInt();

            Packet newPacket;
            newPacket.Header().ADDR = iAddr;
            newPacket.Header().CTRL.CRC = 1;
            newPacket += {static_cast<unsigned char>(CmdType::BUZ)};
            newPacket += {readerNum, toneCode};
            newPacket += {onTime, offTime, count};
            newPacket.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

            std::lock_guard<std::mutex> lk(Actions.Mutex);
            Actions.List.push_back(newPacket);
          }
          else if (type == "TEXT CONTROL")
          {
            std::string textString = message["data"]["text"].asString();
            if (textString.size() > 255)
              textString = textString.substr(0, 255);
            char textSize = textString.size();

            char wrapMode = message["data"]["wrap"].asInt();
            char tempMode = message["data"]["temp"].asInt();
            char textTime = message["data"]["time"].asInt();
            char textRow = message["data"]["row"].asInt() + 1;
            char textColumn = message["data"]["column"].asInt() + 1;

            char textCommand = 1;
            if (wrapMode)
              textCommand += 1;
            if (tempMode)
              textCommand += 2;

            Packet newPacket;
            newPacket.Header().ADDR = iAddr;
            newPacket.Header().CTRL.CRC = 1;
            newPacket += {static_cast<unsigned char>(CmdType::TEXT)};
            newPacket += {readerNum};
            newPacket += {textCommand, textTime, textRow, textColumn, textSize};
            newPacket += textString;
            newPacket.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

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
            newPacket.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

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
            newPacket.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

            std::lock_guard<std::mutex> lk(Actions.Mutex);
            Actions.List.push_back(newPacket);
          }
          else if (type == "OUT CONTROL")
          {
            bool state = message["data"]["state"].asBool();
            bool temporary = message["data"]["temporary"].asBool();
            bool prev_op_complete = message["data"]["prev_op_complete"].asBool();
            int time_ms = message["data"]["time"].asInt();

            uint16_t osdpTime = (time_ms + 99) / 100;
            char* osdpTimeB = reinterpret_cast<char*>(&osdpTime);

            char osdpCode =
                temporary ? state ? 0x05 : 0x06 : prev_op_complete ? state ? 0x04 : 0x03 : state ? 0x02 : 0x01;

            Packet newPacket;
            newPacket.Header().ADDR = iAddr;
            newPacket.Header().CTRL.CRC = 1;
            newPacket += {static_cast<unsigned char>(CmdType::OUT)};
            newPacket += {outNum};
            newPacket += {osdpCode};
            newPacket += {osdpTimeB[0], osdpTimeB[1]};
            newPacket.CtrlPrms().Out.RetryCounter = RootEntry::Instance()->Settings().NumberOfCommandRetries;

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
    else if (topic == LicenseTopic)
    {
      try
      {
        std::string type = message["type"].asString();

        if (type == "CHECK LICENCE")
        {
          std::string newLicense = message["licence"].toStyledString();
          if (newLicense == License.LastChecked)
          {
            if (License.IsCorrupted)
            {
              Json::Value newEvent;
              newEvent["type"] = "LICENCE CORRUPTED";

              const std::string NewMqttEvent = newEvent.toStyledString();
              if (NewMqttEvent.size())
              {
                Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
                Mqtt.publish(nullptr, LicenseTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
              }
            }
          }
          else
          {
            Json::Value jsonValue;
            Json::Reader jsonReader;
            jsonReader.parse(newLicense, jsonValue);

            if (CheckLicense(jsonValue["serial"].asString(), jsonValue["license"].asString(),
                             jsonValue["signature"].asString()))
            {
              License.IsCorrupted = false;
              Message(ml::info, "License is ok\n");
            }
            else
            {
              License.IsCorrupted = true;
              Message(ml::error, "License is corrupted\n");
            }

            License.IsChecked = true;
            License.LastChecked = newLicense;
          }
        }
      }
      catch (std::exception& e)
      {
        Message(ml::error, "excp: %s\n", e.what());
      }
    }
    else if (topic == ConfigSetTopic)
    {
      try
      {
        std::string type = message["type"].asString();

        if ((type == "RELOAD HAL DEVICE LIST") || (type == "RELOAD REDUNDANCY CONFIG") ||
            (type == "UPDATE HAL DEVICE LIST"))
        {
          InputLinesConfiguration.Reload();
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
    Mqtt.subscribe(nullptr, LicenseTopic.c_str());
    Mqtt.subscribe(nullptr, ConfigSetTopic.c_str());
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
} // namespace Application
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
