/**
 * @file     main.cpp
 * @brief    The Hardware Abstraction Layer for the Access Control System
 * @details  Copyright (c) 2019-2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "common/task_config.h"

#include "hw_enumerator.hpp"
#include "r3ms_application.hpp"
#include "r3ms_commands.hpp"
//#include "r3ms_io_statistics.hpp"
#include "r3ms_link.hpp"
#include "r3ms_media.hpp"
#include "r3ms_network.hpp"
#include "r3ms_transport.hpp"
#include "usb_hid_device.hpp"

#include <array>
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

  /* Select the used channel
   */
  const std::string channelName = "channel." + std::to_string(RootEntry::Instance()->Settings().ChannelId);
  Json::Value jsonChannelConfig = jsonConfig.get(channelName.c_str(), Json::Value());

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

  /* Local devices and zones database
   */
  DeviceEnumerator hwEnum;
  while (!hwEnum.IntegrationIsActive())
  {
    if (!RootEntry::Instance()->TaskOn())
      exit(0);

    Message(ml::debug, "R3 integration is not active\n");
    std::this_thread::sleep_for(std::chrono::seconds(1));
  }

  hwEnum.ForEach([&](const DeviceEnumerator::Device& device) {
    Message(ml::info, "device: %d\n", device.Addr);
    for (auto x : device.LocalSecZones)
    {
      Message(ml::info, "  zone: %d (%d)\n", x.first, x.second);
    }
  });

  /* Elementary software watchdog
   */
  int WatchDog = 0;

  /* Init serial port
   */
  Json::Value jsonUsbHidDeviceConfig = jsonChannelConfig.get("HidDevice", Json::Value());

  UsbHidDevice<> UsbHidDeviceInst;
  while (0 != UsbHidDeviceInst.Start(jsonUsbHidDeviceConfig))
  {
    if (!RootEntry::Instance()->TaskOn())
      exit(0);

    Message(ml::debug, "Usb HID device configuration failed\n");
    std::this_thread::sleep_for(std::chrono::seconds(1));
  }

  /* Init R3ms protocol layers
   */
  R3ms::Media::Common<> R3msMediaLayer;
  R3ms::BindInput(UsbHidDeviceInst, R3msMediaLayer);
  R3ms::BindOutput(R3msMediaLayer, UsbHidDeviceInst);

  R3ms::Link::Common R3msLinkLayer;
  R3ms::BindInput(R3msMediaLayer, R3msLinkLayer);
  R3ms::BindOutput(R3msLinkLayer, R3msMediaLayer);

  R3ms::Network::Common R3msNetworkLayer;
  R3ms::BindInput(R3msLinkLayer, R3msNetworkLayer);
  R3ms::BindOutput(R3msNetworkLayer, R3msLinkLayer);

  R3ms::Transport::Common R3msTransportLayer;
  R3ms::BindInput(R3msNetworkLayer, R3msTransportLayer);
  R3ms::BindOutput(R3msTransportLayer, R3msNetworkLayer);

  R3ms::Application::Common R3msApplicationLayer;
  R3ms::BindInput(R3msTransportLayer, R3msApplicationLayer);
  R3ms::BindOutput(R3msApplicationLayer, R3msTransportLayer);

  auto& TopLayerReader = R3msApplicationLayer;
  auto& TopLayerWriter = R3msApplicationLayer;

  std::array<uint32_t, 0xFF> LastSeqNoArr = {};
  std::array<uint64_t, 0xFF> LastTxTimes = {};

  /* This function parses incoming packets and
   * sends a POLL packet to the next device
   */
  TopLayerReader.BindExternalParser([&](R3ms::Packet&& packet) {
    if (!RootEntry::Instance()->TaskOn())
      return;

    try
    {
      WatchDog = 0;

      if (packet.Header().Route != 0x03)
      {
        return;
      }

      if (packet && !packet.FUN().IsReply)
      {
        Message(ml::info, "A non-reply packet received\n");
        packet.print();
        return;
      }

      if (!packet)
      {
        Message(ml::info, "An empty packet received\n");
      }

      if (Message(ml::debug, "packet: "))
      {
        packet.print();
      }

      unsigned char address = packet.ADDR();
      uint32_t& LastSeqNo = LastSeqNoArr[address];
      uint64_t& LastTxTime = LastTxTimes[address];

      if (packet.CtrlPrms().SeqNo == LastSeqNo && hwEnum.CheckDevice(address) && hwEnum.IntegrationIsActive())
      {
        R3ms::Packet newPacket = R3ms::Commands::Device::PollEventCounters_0x20_0x25(address);
        newPacket.CtrlPrms().Out.Poll = true;
        LastSeqNo = newPacket.CtrlPrms().SeqNo;
        LastTxTime = R3ms::GetTickCountMs();
        TopLayerWriter.WriteData(newPacket);
      }
    }
    catch (std::exception& e)
    {
      Message(ml::warning, "Exception: %s\n", e.what());
    }
  });

  R3msLinkLayer.Init();
  R3msNetworkLayer.Init();

  while (hwEnum.IntegrationIsActive())
  {
    if (!RootEntry::Instance()->TaskOn())
      break;

    auto gtc = R3ms::GetTickCountMs();

    hwEnum.ForEach([&](const DeviceEnumerator::Device& device) {
      auto address = device.Addr;
      if (address >= LastTxTimes.size())
        return;

      uint32_t& LastSeqNo = LastSeqNoArr[address];
      uint64_t& LastTxTime = LastTxTimes[address];

      if (gtc > LastTxTimes[address] + RootEntry::Instance()->Settings().RwDelayTimeoutMs + 1000)
      {
        Message(ml::warning, "Start new tx session for device %d with %d zones\n", address, device.LocalSecZones.size());
        R3ms::Packet newPacket = R3ms::Commands::Device::PollEventCounters_0x20_0x25(device.Addr);
        newPacket.CtrlPrms().Out.Poll = true;
        LastSeqNo = newPacket.CtrlPrms().SeqNo;
        LastTxTime = R3ms::GetTickCountMs();
        TopLayerWriter.WriteData(newPacket);
      }
    });

    auto delay = std::chrono::milliseconds(1000);
    std::this_thread::sleep_for(delay);

    if (++WatchDog > 20)
    {
      Message(ml::error, "Main cycle is not active too long\n");
      exit(1);
    }
  }

  UsbHidDeviceInst.Stop();

  return 0;
}

//-------------------------------------------------------------------------------------------------
