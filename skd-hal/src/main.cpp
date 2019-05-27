/**
 * @file     main.cpp
 * @brief    The Hardware Abstraction Layer for the Access Control System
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
#include "osdp_service.hpp"
#include "osdp_transport.hpp"
#include "serial_port.hpp"

#include <fstream>
#include <iostream>
#include <thread>
#include <type_traits>

//-------------------------------------------------------------------------------------------------
void UpdateStatistics(const Osdp::Packet& packet);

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

  /* Select the used channel
   */
  const std::string channelName = std::string("channel.") + std::to_string(RootEntry::Instance()->Settings().ChannelId);
  Json::Value jsonChannelConfig = jsonConfig.get(channelName.c_str(), Json::Value());

  /* Create the list of OSDP devices
   */
  DevicePollEnumerator DevicePollEnum;
  // DevicePollEnum.Init(jsonChannelConfig.get("deviceList", Json::Value()));
  DevicePollEnum.Init();
  if (DevicePollEnum.Empty())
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

  Osdp::Service::Common OsdpServiceCommon;
  Osdp::Service::Reader& OsdpServiceReader = OsdpServiceCommon;
  Osdp::Service::Writer& OsdpServiceWriter = OsdpServiceCommon;
  Osdp::BindInput(OsdpApplicationReader, OsdpServiceReader);
  Osdp::BindOutput(OsdpServiceWriter, OsdpApplicationWriter);

  auto& OsdpTopLayerReader = OsdpServiceReader;
  auto& OsdpTopLayerWriter = OsdpServiceWriter;

  DeviceSearchEnumerator DeviceSearchEnum;

  const int MODE_POLL = 0;
  const int MODE_SEARCH = 1;
  int MODE = MODE_POLL;

  /* This function parses incoming OSDP packets and
   * sends a POLL packet to the next OSDP device
   */
  OsdpTopLayerReader.BindExternalParser([&](Osdp::Packet&& packet) {
    if (!RootEntry::Instance()->TaskOn())
      return;

    if (packet.CtrlPrms().OutOfFlow)
    {
      packet.print();
      fprintf(stderr, "An out-of-flow packed received\n");
      return;
    }

    // Parse received packet
    switch (MODE)
    {
    case MODE_SEARCH:
    {
      size_t delay = DeviceSearchEnum.GetCurrDevice().delay + RootEntry::Instance()->Settings().OsdpBusTimeoutMs;
      if (delay)
        std::this_thread::sleep_for(std::chrono::milliseconds(delay));

      MODE = MODE_POLL;

      break;
    }
    case MODE_POLL:
    default:
    {
      UpdateStatistics(packet);

      size_t delay = DevicePollEnum.GetCurrDevice().delay + RootEntry::Instance()->Settings().OsdpBusTimeoutMs;
      if (delay)
        std::this_thread::sleep_for(std::chrono::milliseconds(delay));

      if (!DeviceSearchEnum.Empty())
        MODE = MODE_SEARCH;

      break;
    }
    }

    // Send new packet
    switch (MODE)
    {
    case MODE_SEARCH:
    {
      /* Send an ID packet to the next device
       */
      Osdp::Packet OutputPacket = DeviceSearchEnum.GetNextIdPacket();

      if (OutputPacket)
      {
        printf("Search send %u\n", OutputPacket.Header().ADDR);
        OsdpTopLayerWriter.WriteData(OutputPacket);
        break;
      }

      MODE = MODE_POLL;
      printf("Switch to POLL mode\n");
    }
    case MODE_POLL:
    default:
    {
      /* Send a POLL packet to the next OSDP device in the hardware configuration
       */
      Osdp::Packet OutputPacket = DevicePollEnum.GetNextPollPacket();
      OsdpTopLayerWriter.WriteData(OutputPacket);

      break;
    }
    }
  });

  /* Send a POLL packet to the first OSDP device in the hardware configuration
   */
  Osdp::Packet OutputPacket = DevicePollEnum.GetNextPollPacket();
  OsdpTopLayerWriter.WriteData(OutputPacket);

  while (RootEntry::Instance()->TaskOn())
  {
    std::this_thread::sleep_for(std::chrono::seconds(1));
  }

  SerialPortInst.Stop();

  return 0;
}

//-------------------------------------------------------------------------------------------------
void UpdateStatistics(const Osdp::Packet& packet)
{
  if (!packet)
    return;

  if (RootEntry::Instance()->Settings().Stats)
  {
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

//-------------------------------------------------------------------------------------------------
