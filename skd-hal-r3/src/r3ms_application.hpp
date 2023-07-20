/**
 * @file     r3ms_application.hpp
 * @brief    Application layer
 * @details  .
 *  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "r3ms_commands.hpp"
#include "r3ms_common.h"
#include "redis_client.hpp"

#include <jsoncpp/json/json.h>
#include <mosquittopp.h>

#include <chrono>
#include <thread>

//-------------------------------------------------------------------------------------------------
namespace R3ms
{
namespace Application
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
    Mqtt.unsubscribe(nullptr, CommandsTopic.c_str());
    Mqtt.unsubscribe(nullptr, ConfigTopic.c_str());
    Mqtt.OnMessageCallback = 0;
    Mqtt.OnConnectCallback = 0;
  };

protected:
  void MqttOnMessageCallback(const std::string& topic, const Json::Value& message)
  {
    Message(ml::trace, ">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
    if (topic == CommandsTopic)
    {
      try
      {
        std::string type = message["type"].asString();
        if (type == "SET SECURITY ON" || type == "SET SECURITY OFF" || type == "SET ALARM")
        {
          std::lock_guard<std::mutex> lk(DelayedCommands.M);
          char command = 0;
          if(type == "SET SECURITY ON")     command = 0x08;
          if(type == "SET SECURITY OFF")    command = 0x09;
          if(type == "SET ALARM")           command = 0x1C;

          for (const auto& x : message["zones"])
          {
            uint32_t globalZoneAddress = x.asInt();
            try
            {
              auto secZone = HwEnum.GetLockedSecZoneRef(globalZoneAddress);
              for (const auto& x : secZone->OnDevice)
              {
                uint16_t deviceAddress = x.first;
                uint16_t localZoneAddress = x.second.LocalAddress;

                R3ms::Packet packet = R3ms::Commands::Device::Template(deviceAddress);
                packet += {0x02, 0x54, command};
                packet += ToBigEndian(localZoneAddress);
                packet += {0, 0, 0, 0, 0};
                DelayedCommands.List[deviceAddress].push_back(packet);
              }
            }
            catch (std::exception& e)
            {
              Message(ml::warning, "Warning: %s\n", e.what());
            }
          }
        }
      }
      catch (std::exception& e)
      {
        Message(ml::error, "Error: %s\n", e.what());
      }
    }
    else if (topic == "ConfigTopic")
    {
      try
      {
        std::string type = message["type"].asString();
        if (type == "RELOAD R3 CONFIG")
        {
          // pass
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
    Mqtt.subscribe(nullptr, ConfigTopic.c_str());
  }

private:
  __disallow_copy_and_move(Base);

protected:
  Mqtt::Client Mqtt{"AppBase:" + GetUuid(), true};
  std::string EventsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/events/r3";
  std::string CommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/commands/r3";
  std::string ConfigTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/set";

  DeviceEnumerator HwEnum;

  const int MaxAddr = 0x7F;
  struct
  {
    uint32_t LastSeqNo;
    uint32_t LastLogCtr;
    uint32_t NextReadedLog;
  } DeviceStatus[0x7F /*MaxAddr*/] = {};

  struct
  {
    std::map<int, std::list<R3ms::Packet>> List;
    std::mutex M;
  } DelayedCommands;
};

//-------------------------------------------------------------------------------------------------
class Reader : protected virtual Base
{
public:
  Reader() = default;
  virtual ~Reader() = default;

  void ParseData(Packet&& packet)
  {
    return RunExternalParser(std::move(packet));
  }

  void BindExternalParser(const std::function<void(Packet&& dref)>& callback)
  {
    ExternalParserCallback = callback;
  }

protected:
  void RunExternalParser(Packet&& packet)
  {
    try
    {
      auto address = packet.ADDR();
      auto DATA = packet.DATA();
      auto device = HwEnum.GetLockedDeviceRef(address);

      if (address >= MaxAddr)
        throw std::runtime_error("Invalid address");

      if (!device->Init)
      {
        if (packet.FUN().Code == 0x01 && packet.FUN().IsReply && !packet.FUN().Error)
        {
          if (DATA[1] == 0x62)
          {
            device->Init = true;
          }
        }
      }

      if (packet.FUN().IsReply && !packet.FUN().Error)
      {
        switch (packet.FUN().Code)
        {
        case 0x01:
        {
          switch (DATA[1])
          {
          case 0x62:
          {
            Json::Value newEvent;
            newEvent["type"] = "STATUS";
            newEvent["zones"] = Json::Value(Json::arrayValue);

            for (int i = 2; i < packet.SizeofDATA(); i += 6)
            {
              const uint16_t* pZone = reinterpret_cast<const uint16_t*>(&DATA[i]);
              const uint32_t* pStatus = reinterpret_cast<const uint32_t*>(&DATA[i + 2]);

              uint32_t globalZoneAddress = 0;
              uint16_t localZoneAddress = ReorderBytes(*pZone);
              uint32_t zoneStatus = ReorderBytes(*pStatus);

              if (0xFFFF == localZoneAddress)
                break;

              for (const auto& zone : device->LocalSecZones)
              {
                if (localZoneAddress == zone.first)
                {
                  globalZoneAddress = zone.second;
                  break;
                }
              }

              if (globalZoneAddress)
              {
                auto secZone = HwEnum.GetLockedSecZoneRef(globalZoneAddress);
                secZone->OnDevice[address].ZoneStatus = zoneStatus;

                Json::Value state;
                state["id"] = globalZoneAddress;
                state["status"] = PrintSecZoneStatus(secZone);
                newEvent["zones"].append(state);
              }
              else
              {
                Message(ml::warning, "Unregistereg local zone: %d on device %d\n", localZoneAddress, address);
              }
            }

            const std::string NewMqttEvent = newEvent.toStyledString();
            Mqtt.publish(nullptr, EventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
          }
          break;
          default:
          {
            ;
          }
          break;
          }
        }
        break;
        case 0x20:
        {
          switch (DATA[1])
          {
          case 0x25:
          {
            uint32_t& LastLogCtr = DeviceStatus[address].LastLogCtr;
            uint32_t& NextReadedLog = DeviceStatus[address].NextReadedLog;
            uint32_t& LastSeqNo = DeviceStatus[address].LastSeqNo;
            uint32_t _lastLogCtr = DATA[6] << 24 | DATA[7] << 16 | DATA[8] << 8 | DATA[9];

            if (!NextReadedLog)
              NextReadedLog = _lastLogCtr - 1;

            if (LastLogCtr != _lastLogCtr)
            {
              LastLogCtr = _lastLogCtr;

              if (NextReadedLog <= LastLogCtr)
              {
                std::lock_guard<std::mutex> lk(DelayedCommands.M);
                R3ms::Packet packet = R3ms::Commands::Device::Template(address);
                packet += {0x20, 0x20, 0x02};
                char idx[4] = {static_cast<char>(NextReadedLog >> 24), static_cast<char>(NextReadedLog >> 16),
                               static_cast<char>(NextReadedLog >> 8), static_cast<char>(NextReadedLog)};
                packet += {idx[0], idx[1], idx[2], idx[3]};
                DelayedCommands.List[address].push_back(packet);
              }
            }
          }
          break;
          case 0x20:
          {
            uint32_t& LastLogCtr = DeviceStatus[address].LastLogCtr;
            uint32_t& NextReadedLog = DeviceStatus[address].NextReadedLog;
            uint32_t& LastSeqNo = DeviceStatus[address].LastSeqNo;

            NextReadedLog++;

            if (DATA[2] == 0x02) // security log
            {
              uint32_t readedLogCtr = DATA[3] << 24 | DATA[4] << 16 | DATA[5] << 8 | DATA[6];
              if (DATA[7] == 0x31) // enable-disable zone event
              {
                bool type = DATA[12] == 0x00;
                uint16_t zoneAddress = DATA[26] | DATA[27] << 8;
                uint32_t globalZoneAddress = 0;

                for (const auto& zone : device->LocalSecZones)
                {
                  if (zoneAddress == zone.second)
                  {
                    globalZoneAddress = zoneAddress;
                    break;
                  }
                }

                Message(ml::info, "globalZoneAddress: %d    zoneAddress: %d\n", globalZoneAddress, zoneAddress);

                if (globalZoneAddress)
                {
                  uint32_t zoneStatus = 0;
                  Message(ml::info, "DATA[12] %d\n", DATA[12]);
                  if (0x00 == DATA[12])
                  {
                    Message(ml::info, "Enable zone %d\n", globalZoneAddress);
                    zoneStatus = 0x00000001;
                  }
                  else if (0x01 == DATA[12])
                  {
                    Message(ml::info, "Disable zone %d\n", globalZoneAddress);
                    zoneStatus = 0x00040000;
                  }
                  else
                  {
                    Message(ml::info, "Control zone %d (code = %02X)\n", globalZoneAddress, DATA[12]);
                  }

                  auto secZone = HwEnum.GetLockedSecZoneRef(globalZoneAddress);
                  secZone->OnDevice[address].ZoneStatus = zoneStatus;

                  Json::Value newEvent;
                  newEvent["type"] = "STATUS";
                  newEvent["zones"] = Json::Value(Json::arrayValue);
                  Json::Value state;
                  state["id"] = globalZoneAddress;
                  state["status"] = PrintSecZoneStatus(secZone);
                  newEvent["zones"].append(state);

                  const std::string NewMqttEvent = newEvent.toStyledString();
                  Mqtt.publish(nullptr, EventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
                }
                else
                {
                  Message(ml::warning, "Unregistereg global zone: %d on device %d\n", globalZoneAddress, address);
                }
              }
            }

            if (NextReadedLog <= LastLogCtr)
            {
              std::lock_guard<std::mutex> lk(DelayedCommands.M);
              R3ms::Packet packet = R3ms::Commands::Device::Template(address);
              packet += {0x20, 0x20, 0x02};
              char idx[4] = {static_cast<char>(NextReadedLog >> 24), static_cast<char>(NextReadedLog >> 16),
                             static_cast<char>(NextReadedLog >> 8), static_cast<char>(NextReadedLog)};
              packet += {idx[0], idx[1], idx[2], idx[3]};
              DelayedCommands.List[address].push_back(packet);
            }
          }
          break;
          default:
          {
            ;
          }
          break;
          }
        }
        break;
        default:
        {
          ;
        }
        break;
        }
      }
    }
    catch (std::exception& e)
    {
      Message(ml::warning, "Exception: %s\n", e.what());
    }

    if (ExternalParserCallback)
      ExternalParserCallback(std::move(packet));
  }

  std::string PrintSecZoneStatus(DeviceEnumerator::LockedSecZoneRef& secZone)
  {
    uint32_t SummaryStatus = 0xFFFFFFFF;
    for (const auto& x : secZone->OnDevice)
    {
      SummaryStatus &= x.second.ZoneStatus;
    }
    if ((SummaryStatus & 0x00040001) == 0x00000001)
      return "SECURITY ON";
    if ((SummaryStatus & 0x00040001) == 0x00040000)
      return "SECURITY OFF";
    return "";
  }

private:
  __disallow_copy_and_move(Reader);

private:
  std::function<void(Packet&& dref)> ExternalParserCallback = nullptr;
}; // namespace Application

//-------------------------------------------------------------------------------------------------
class Writer : protected virtual Base
{
public:
  Writer() = default;
  virtual ~Writer() = default;

  void WriteData(Packet& ref)
  {
    WriteDataEx(ref);
  }

  void BindExternalWriter(const std::function<void(Packet& ref)>& callback)
  {
    ExternalWriterCallback = callback;
  }

protected:
  virtual void WriteDataEx(Packet& packet)
  {
    if (!ExternalWriterCallback)
      return;

    if (!packet.CtrlPrms().Out.Poll) // Non-replaceable packet
      return ExternalWriterCallback(packet);

    try
    {
      auto address = packet.ADDR();
      auto device = HwEnum.GetLockedDeviceRef(address);

      if (address >= MaxAddr)
        throw std::runtime_error("Invalid address");

      /* This block inits mc-1 (remote server). Ristriction of parcel length is 255 bytes.
         If zones is more then 255 for 1 divice, it needs to be inited the next way:
         _____________________________________________________________________
         |                                         | |                       |
         | number of the zone from which to config |-| zones count to config |
         |_________________________________________|_|_______________________|

         For example: 1 device 500 zones is : |00 01 [FF]| |01 00 [F5]| 255 zones fron zone 1 + 245 zones from zone 256
      */

      if (!device->Init)
      {
        R3ms::Packet newPacket = R3ms::Commands::Device::Template(address);
        newPacket.CtrlPrms().SeqNo = packet.CtrlPrms().SeqNo;
        newPacket += {0x01, 0x62};

        auto LocalSecZonesCount = static_cast<uint16_t>(device->LocalSecZones.size());
        uint8_t ZoneChunk = 255;
        
        for(uint32_t CurrentZone = 1; CurrentZone <= LocalSecZonesCount; CurrentZone+=ZoneChunk)
        {
          if((LocalSecZonesCount - CurrentZone) < ZoneChunk)
          {
            newPacket += ToBigEndian(static_cast<uint16_t>(CurrentZone));
            newPacket += {static_cast<uint8_t>(LocalSecZonesCount % ZoneChunk)};
          }
          else
          {
            newPacket += ToBigEndian(static_cast<uint16_t>(CurrentZone));
            newPacket += {ZoneChunk};
          }
        }

        if (newPacket.SizeofDATA() > 2)
        {
          return ExternalWriterCallback(newPacket);
        }
      }

      if (!DelayedCommands.List[address].empty())
      {
        std::lock_guard<std::mutex> lk(DelayedCommands.M);
        uint32_t& LastSeqNo = DeviceStatus[address].LastSeqNo;

        R3ms::Packet newPacket = DelayedCommands.List[address].front();
        newPacket.CtrlPrms().SeqNo = packet.CtrlPrms().SeqNo;
        DelayedCommands.List[address].pop_front();

        LastSeqNo = newPacket.CtrlPrms().SeqNo;
        return ExternalWriterCallback(newPacket);
      }
    }
    catch (std::exception& e)
    {
      Message(ml::warning, "Exception: %s\n", e.what());
    }

    ExternalWriterCallback(packet);
  }

private:
  __disallow_copy_and_move(Writer);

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
  __disallow_copy_and_move(Common);

  uint32_t CheckingSeqNo = 0;
};

//-------------------------------------------------------------------------------------------------
} // namespace Application
} // namespace R3ms

//-------------------------------------------------------------------------------------------------
