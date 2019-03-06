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

    Osdp::Command::Reader OsdpCommandReader;
    Osdp::Command::Writer OsdpCommandWriter;

    Osdp::BindInput(OsdpTransportReader, OsdpCommandReader);
    Osdp::BindOutput(OsdpCommandWriter, OsdpTransportWriter);

    Osdp::Packet OutputPacket;
    OutputPacket.Header().ADDR = 1;
    OutputPacket.Header().CTRL.CRC = 1;
    OutputPacket += {0x60};

    int pollCtr = 0;

    OsdpCommandReader.BindExternalParser([&](Osdp::Packet&& packet) {
      if (!RootEntry::Instance()->TaskOn())
        return;

      if (!packet)
      {
        printf("An empty packed received\n");
        OsdpCommandWriter.WriteData(OutputPacket);
        return;
      }

      if (packet.CtrlPrms().OutOfFlow)
      {
        printf("An out-of-flow packed received\n");
        return;
      }

      size_t size = packet.size();
      printf("------ OSDP packet received [len = %lu]\n", size);

      static long int bCtr, pCtr;
      fprintf(stderr, "%s%9lu /%9lu", bCtr ? "\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b" : "", bCtr += size, ++pCtr);

      printf("++++++ OSDP packet send\n");

      OsdpCommandWriter.WriteData(OutputPacket);
      pollCtr++;
    });

    printf("++++++ OSDP packet send\n");
    OsdpCommandWriter.WriteData(OutputPacket);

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
