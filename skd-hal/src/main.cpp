/**
 * @file     main.cpp
 * @brief    The Hardware Abstraction Layer for the Access Control System
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "common/task_config.h"

#include "hw_enumerator.hpp"
#include "osdp_application.hpp"
#include "osdp_command.hpp"
#include "osdp_encryption.hpp"
#include "osdp_io_statistics.hpp"
#include "osdp_link.hpp"
#include "osdp_management.hpp"
#include "osdp_mkd_redundancy.hpp"
#include "osdp_poll.hpp"
#include "osdp_secure_session.hpp"
#include "osdp_service.hpp"
#include "osdp_template.hpp"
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
  const std::string channelName = "channel." + std::to_string(RootEntry::Instance()->Settings().ChannelId);
  Json::Value jsonChannelConfig = jsonConfig.get(channelName.c_str(), Json::Value());

  /* Elementary software watchdog
   */
  int WatchDog = 0;

  /* Waiting for redis load
   */
  while (true)
  {
    try
    {
      Redis::Client rcli;
      if (rcli.PING())
        break;
    }
    catch (std::exception&)
    {
    }
    std::this_thread::sleep_for(std::chrono::milliseconds(100));
  }

  /* Init serial port
   */
  Json::Value jsonSerialPortConfig = jsonChannelConfig.get("serialPort", Json::Value());

  constexpr size_t spInputBuffer = Osdp::MaxPacketSize * 2;
  constexpr size_t trInputBuffer = Osdp::MaxPacketSize * 4;

  SerialPort<spInputBuffer> SerialPortInst;
  if (0 != SerialPortInst.Start(jsonSerialPortConfig))
  {
    Message(ml::error, "Serial port configuration failed\n");
    exit(1);
  }

  /* Init OSDP protocol layers
   */
  Osdp::Link::Reader<trInputBuffer> OsdpLinkLayerReader;
  Osdp::Link::Writer OsdpLinkLayerWriter;

  while (RootEntry::Instance()->TaskOn())
  {
    auto delay = std::chrono::milliseconds(RootEntry::Instance()->Settings().OsdpRwDelayTimeoutMs + 100);
    std::this_thread::sleep_for(delay);
  }


  Osdp::BindInput(SerialPortInst, OsdpLinkLayerReader);
  Osdp::BindOutput(OsdpLinkLayerWriter, SerialPortInst);

  Osdp::Encryption::Common OsdpEncryptionLayer;
  Osdp::Transport::Common OsdpTransportLayer;

  Osdp::BindInput(OsdpLinkLayerReader, OsdpTransportLayer);
  Osdp::BindOutput(OsdpEncryptionLayer, OsdpLinkLayerWriter);

  Osdp::BindInput(OsdpTransportLayer, OsdpEncryptionLayer);
  Osdp::BindOutput(OsdpTransportLayer, OsdpEncryptionLayer);

  Osdp::IoStatistics::Common OsdpIoStatisticsLayer;
  Osdp::BindInput(OsdpEncryptionLayer, OsdpIoStatisticsLayer);
  Osdp::BindOutput(OsdpIoStatisticsLayer, OsdpTransportLayer);

  Osdp::Command::Common OsdpCommandLayer;
  Osdp::BindInput(OsdpIoStatisticsLayer, OsdpCommandLayer);
  Osdp::BindOutput(OsdpCommandLayer, OsdpIoStatisticsLayer);

  Osdp::Application::Common OsdpApplicationLayer;
  Osdp::BindInput(OsdpCommandLayer, OsdpApplicationLayer);
  Osdp::BindOutput(OsdpApplicationLayer, OsdpCommandLayer);

  Osdp::Service::Common OsdpServiceLayer;
  Osdp::BindInput(OsdpApplicationLayer, OsdpServiceLayer);
  Osdp::BindOutput(OsdpServiceLayer, OsdpApplicationLayer);

  Osdp::Template::Common OsdpMkdRedundancyLayer; // presented as Osdp::Template (disabled)
  Osdp::BindInput(OsdpServiceLayer, OsdpMkdRedundancyLayer);
  Osdp::BindOutput(OsdpMkdRedundancyLayer, OsdpServiceLayer);

  Osdp::SecureSession::Common OsdpSecureSessioLayer;
  Osdp::BindInput(OsdpMkdRedundancyLayer, OsdpSecureSessioLayer);
  Osdp::BindOutput(OsdpSecureSessioLayer, OsdpMkdRedundancyLayer);

  Osdp::Poll::Common OsdpPollLayer;
  Osdp::BindInput(OsdpSecureSessioLayer, OsdpPollLayer);
  Osdp::BindOutput(OsdpPollLayer, OsdpSecureSessioLayer);

  Osdp::Management::Common OsdpManagementLayer;
  Osdp::BindInput(OsdpPollLayer, OsdpManagementLayer);
  Osdp::BindOutput(OsdpManagementLayer, OsdpPollLayer);

  auto& OsdpTopLayerReader = OsdpManagementLayer;
  auto& OsdpTopLayerWriter = OsdpManagementLayer;

  /* This function parses incoming OSDP packets and
   * sends a POLL packet to the next OSDP device
   */
  OsdpTopLayerReader.BindExternalParser([&](Osdp::Packet&& packet) {
    if (!RootEntry::Instance()->TaskOn())
      return;

    WatchDog = 0;

    if (packet.CtrlPrms().OutOfFlow)
    {
      if (Message(ml::debug, "An out-of-flow packed received: "))
      {
        packet.print();
      }
      return;
    }

    UpdateStatistics(packet);

    // Programmable delay for a non-zero-address device
    if (size_t delay =
            packet.Header().ADDR != Osdp::InternalProxyAddress ? RootEntry::Instance()->Settings().OsdpBusTimeoutMs : 0)
    {
      std::this_thread::sleep_for(std::chrono::milliseconds(delay));
    }

    // Send a regular empty packet to the poll layer
    Osdp::Packet OutputPacket = Osdp::Packet();
    OsdpTopLayerWriter.WriteData(OutputPacket);
  });

  {
    // Send a first empty packet to the poll layer
    Osdp::Packet OutputPacket = Osdp::Packet();
    OsdpTopLayerWriter.WriteData(OutputPacket);
  }

  while (RootEntry::Instance()->TaskOn())
  {
    auto delay = std::chrono::milliseconds(RootEntry::Instance()->Settings().OsdpRwDelayTimeoutMs + 100);
    std::this_thread::sleep_for(delay);

    if (++WatchDog > 100)
    {
      Message(ml::error, "Main cycle is not active too long\n");
      exit(1);
    }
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
