/**
 * @file     test1.cpp
 * @brief    Test project
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "runtime/task_config.h"

#include "hw_enumerator.hpp"
#include "osdp_application.hpp"
#include "osdp_command.hpp"
#include "osdp_link.hpp"
#include "osdp_transport.hpp"
#include "serial_port.hpp"

#include <fstream>
#include <iostream>
#include <thread>
#include <type_traits>

//-------------------------------------------------------------------------------------------------
int main(int argc, char** argv)
{
  /* Start the program initialization
   */
  RootEntry::Instance()->ParseInputArgs(argc, argv);
  RootEntry::Instance()->CheckInputArgs();
  RootEntry::Instance()->PrintAboutInfo();
  RootEntry::Instance()->ApplyInputArgs();

  /* Read the config file
   */
  std::ifstream ConfigFile(RootEntry::Instance()->Settings().MainConfigFile);
  Json::Reader jsonReader;
  Json::Value jsonConfig;
  jsonReader.parse(ConfigFile, jsonConfig);

  /* Select
   */
  const std::string channelName = std::string("channel.") + std::to_string(RootEntry::Instance()->Settings().ChannelId);
  Json::Value jsonChannelConfig = jsonConfig.get(channelName.c_str(), Json::Value());

  /* Create the list of OSDP devices
   */
  HwEnumerator DeviceList;
  // DeviceList.Init(jsonChannelConfig.get("deviceList", Json::Value()));
  DeviceList.Init();
  if (DeviceList.Empty())
  {
    fprintf(stderr, "Not found any device in the configuration\n");
    exit(1);
  }

  /* Init serial port
   */
  Json::Value jsonSerialPortConfig = jsonChannelConfig.get("serialPort", Json::Value());

  constexpr size_t spInputBuffer = Osdp::MaxPacketSize * 2;
  constexpr size_t trInputBuffer = Osdp::MaxPacketSize * 4;

  SerialPort<spInputBuffer> SerialPortInst;
  if (0 != SerialPortInst.Start(jsonSerialPortConfig))
  {
    fprintf(stderr, "Serial port configuration failed\n");
    exit(1);
  }

  /* Init OSDP protocol layers
   */
  Osdp::Link::Reader<trInputBuffer> OsdpLinkReader;
  Osdp::Link::Writer OsdpLinkWriter;
  Osdp::BindInput(SerialPortInst, OsdpLinkReader);
  Osdp::BindOutput(OsdpLinkWriter, SerialPortInst);

  Osdp::Transport::Common OsdpTransportCommon;
  Osdp::Transport::Reader& OsdpTransportReader = OsdpTransportCommon;
  Osdp::Transport::Writer& OsdpTransportWriter = OsdpTransportCommon;
  Osdp::BindInput(OsdpLinkReader, OsdpTransportReader);
  Osdp::BindOutput(OsdpTransportWriter, OsdpLinkWriter);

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

  int search_mode = 0;
  int search_cnt = 0;
  auto OsdpSearch = [&](const Osdp::Packet& packet, bool start = false) -> bool {
    static int search_addr;

    if (start)
      search_addr = 1;

    if (search_addr > 10 /*0x7E*/)
      search_addr = 0;

    if (search_addr == 0)
    {
      return true;
    }
    else
    {
      // Parse ansver
      if (!packet)
        packet.print();
    }

    printf("search_addr = %u\n", search_addr);

    // Delay due to parsec troubles
    std::this_thread::sleep_for(std::chrono::milliseconds(100));

    // Send packet
    Osdp::Packet OutputPacket;
    OutputPacket.Header().ADDR = search_addr;
    OutputPacket.Header().CTRL.CRC = 1;
    OutputPacket += {static_cast<unsigned char>(Osdp::CmdType::ID)};
    OsdpApplicationWriter.WriteData(OutputPacket);

    search_addr++;

    return false;
  };

  /* Init OSDP POLL packet
   */
  Osdp::Packet OutputPacket;
  OutputPacket.Header().ADDR = DeviceList.GetNextDevice().addr;
  OutputPacket.Header().CTRL.CRC = 1;
  OutputPacket += {static_cast<unsigned char>(Osdp::CmdType::POLL)};

  /* This function parses incoming OSDP packets and
   * sends a POLL packet to the next OSDP device
   */
  OsdpApplicationReader.BindExternalParser([&](Osdp::Packet&& packet) {
    if (!RootEntry::Instance()->TaskOn())
      return;

    if (!search_mode && search_cnt < 2)
    {
      search_mode = 1;
      search_cnt++;
    }

    if (search_mode)
    {
      if (OsdpSearch(packet, search_mode == 1))
      {
        search_mode = 0;
      }
      else
      {
        search_mode = 2;
        return;
      }
    }

    if (RootEntry::Instance()->Settings().Stats)
    {
      if (!packet)
      {
        // fprintf(stderr, "An empty packet received\n");
      }
      else
      {
        if (packet.CtrlPrms().OutOfFlow)
        {
          packet.print();
          fprintf(stderr, "An out-of-flow packed received\n");
          return;
        }

        if (0 != packet.Header().ADDR)
        {
          size_t size = packet.size();
          static long int bCtr, pCtr;
          static float gtc = Osdp::GetTickCountMs() - 1;
          float now = Osdp::GetTickCountMs();
          fprintf(stderr, "%s%9lu /%9lu (%5lu /%5lu)",
                  bCtr ? "\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b\b" : "", bCtr += size,
                  ++pCtr, (unsigned long)(bCtr / ((now - gtc) / 1000)), (unsigned long)(pCtr / ((now - gtc) / 1000)));
        }
      }
    }

    if (DeviceList.GetCurrDevice().delay)
      std::this_thread::sleep_for(std::chrono::milliseconds(DeviceList.GetCurrDevice().delay));

    /* Send a POLL packet to the next OSDP device in the hardware configuration
     */
    OutputPacket.Header().ADDR = DeviceList.GetNextDevice().addr;
    OsdpApplicationWriter.WriteData(OutputPacket);
  });

  /* Send a POLL packet to the first OSDP device in the hardware configuration
   */
  OsdpApplicationWriter.WriteData(OutputPacket);

  while (RootEntry::Instance()->TaskOn())
  {
    std::this_thread::sleep_for(std::chrono::seconds(1));
  }

  SerialPortInst.Stop();

  return 0;
}

//-------------------------------------------------------------------------------------------------
