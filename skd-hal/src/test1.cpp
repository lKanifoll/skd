/**
 * @file     test1.cpp
 * @brief    Test project
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "runtime/task_config.h"

#include <thread>

#include <fstream>
#include <iostream>
#include <type_traits>

#include "osdp_application.hpp"
#include "osdp_command.hpp"
#include "osdp_mediaaccess.hpp"
#include "osdp_transport.hpp"
#include "serial_port.hpp"

//-------------------------------------------------------------------------------------------------
int main(int argc, char** argv)
{
  // Start the program initialization
  RootEntry::Instance()->ParseInputArgs(argc, argv);
  RootEntry::Instance()->CheckInputArgs();
  RootEntry::Instance()->PrintAboutInfo();
  RootEntry::Instance()->ApplyInputArgs();

  std::ifstream ConfigFile(RootEntry::Instance()->Settings().MainConfigFile);

  Json::Reader jsonReader;
  Json::Value jsonValue;
  jsonReader.parse(ConfigFile, jsonValue);

  Json::Value jsonSPConfValue = jsonValue.get("serialPort", Json::Value());

  constexpr size_t spInputBuffer = Osdp::MaxPacketSize * 2;
  constexpr size_t trInputBuffer = Osdp::MaxPacketSize * 4;

  SerialPort<spInputBuffer> SerialPortInst;
  if (0 == SerialPortInst.Start(jsonSPConfValue))
  {
    Osdp::MediaAccess::Reader<trInputBuffer> OsdpMediaReader;
    Osdp::MediaAccess::Writer OsdpMediaWriter;

    Osdp::BindInput(SerialPortInst, OsdpMediaReader);
    Osdp::BindOutput(OsdpMediaWriter, SerialPortInst);

    Osdp::Transport::Common OsdpTransportCommon;
    Osdp::Transport::Reader& OsdpTransportReader = OsdpTransportCommon;
    Osdp::Transport::Writer& OsdpTransportWriter = OsdpTransportCommon;

    Osdp::BindInput(OsdpMediaReader, OsdpTransportReader);
    Osdp::BindOutput(OsdpTransportWriter, OsdpMediaWriter);

    Osdp::Command::Common OsdpCommandCommon;
    Osdp::Command::Reader& OsdpCommandReader = OsdpCommandCommon;
    Osdp::Command::Writer& OsdpCommandWriter = OsdpCommandCommon;

    Osdp::BindInput(OsdpTransportReader, OsdpCommandReader);
    Osdp::BindOutput(OsdpCommandWriter, OsdpTransportWriter);

    Osdp::Application::Common OsdpApplicationCommon;
    Osdp::Application::Reader& OsdpApplicationReader = OsdpApplicationCommon;
    Osdp::Application::Writer& OsdpApplicationWriter = OsdpApplicationCommon;

    Osdp::BindInput(OsdpCommandReader, OsdpApplicationReader);
    Osdp::BindOutput(OsdpApplicationWriter, OsdpCommandWriter);

    struct Device
    {
      int addr = -1;
      int delay = 0;
    };
    std::list<Device> DeviceList;

    auto GetCurrDevice = [&DeviceList]() -> const Device& {
      return DeviceList.back();
      ;
    };

    auto GetNextDevice = [&DeviceList]() -> const Device& {
      DeviceList.push_back(DeviceList.front());
      DeviceList.pop_front();
      return DeviceList.back();
    };

    if (1)
    {
      Json::Value jsonDevListValue = jsonValue.get("deviceList", Json::Value());

      if (!jsonDevListValue.empty())
      {
        for (int idx = 0; !jsonDevListValue[idx].empty(); idx++)
        {
          try
          {
            Device newDevice;

            if (!jsonDevListValue[idx]["addr"].empty() && jsonDevListValue[idx]["addr"].isInt())
              newDevice.addr = jsonDevListValue[idx]["addr"].asInt();

            if (!jsonDevListValue[idx]["delay"].empty() && jsonDevListValue[idx]["delay"].isInt())
              newDevice.delay = jsonDevListValue[idx]["delay"].asInt();

            if (newDevice.addr >= 0 && newDevice.addr <= 0x7F)
              DeviceList.push_back(newDevice);
          }
          catch (std::exception& e)
          {
            fprintf(stderr, "Parse data error: %s\n", e.what());
          }
        }
      }
    }

    if (DeviceList.empty())
    {
      fprintf(stderr, "Not found any device in the configuration\n");
      exit(1);
    }

    Osdp::Packet OutputPacket;
    OutputPacket.Header().ADDR = GetNextDevice().addr;
    OutputPacket.Header().CTRL.CRC = 1;
    OutputPacket += {0x60};

    OsdpApplicationReader.BindExternalParser([&](Osdp::Packet&& packet) {
      if (!RootEntry::Instance()->TaskOn())
        return;

      if (packet.size() > 6)
        packet.print();

      if (GetCurrDevice().delay)
        std::this_thread::sleep_for(std::chrono::milliseconds(GetCurrDevice().delay));

      OutputPacket.Header().ADDR = GetNextDevice().addr;

      if (!packet)
      {
        fprintf(stderr, "An empty packet received\n");
        // packet.print();
        OsdpApplicationWriter.WriteData(OutputPacket);
        return;
      }

      if (packet.CtrlPrms().OutOfFlow)
      {
        fprintf(stderr, "An out-of-flow packed received\n");
        // packet.print();
        return;
      }

      size_t size = packet.size();
      // printf("------ OSDP packet received [len = %lu]\n", size);

      static long int bCtr, pCtr;
      //printf("%s%9lu /%9lu", bCtr ? "\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b" : "", bCtr += size, ++pCtr);

      // printf("++++++ OSDP packet send\n");

      OsdpApplicationWriter.WriteData(OutputPacket);
    });

    // printf("++++++ OSDP packet send\n");
    OsdpApplicationWriter.WriteData(OutputPacket);

    while (RootEntry::Instance()->TaskOn())
    {
      sleep(1);
    }

    SerialPortInst.Stop();
  }
  else
  {
    return 1;
  }

  return 0;
}

//-------------------------------------------------------------------------------------------------
