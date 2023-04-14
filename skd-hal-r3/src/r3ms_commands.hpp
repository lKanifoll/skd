/**
 * @file     r3ms_commands.hpp
 * @brief    .
 * @details  .
 *  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "r3ms_common.h"

#include <map>

//-------------------------------------------------------------------------------------------------
namespace R3ms
{
namespace Commands
{
//-------------------------------------------------------------------------------------------------
namespace LocalDevice
{
Packet Template()
{
  Packet packet;
  packet.Header().Route = 0x01;
  return packet;
}

Packet EnableSeqNo()
{
  Packet packet = Template();
  packet += {0x02, 0x34, 1};
  return packet;
}

Packet EnableExtendedByte()
{
  Packet packet = Template();
  packet += {0x02, 0x37};
  return packet;
}

Packet GetDeviceMode()
{
  Packet packet = Template();
  packet += {0x01, 0x01};
  return packet;
}

Packet SetConfiguration(size_t addr, size_t baudrate, const std::map<int, int>& deviceList)
{
  if (!addr || addr > 255)
  {
    Message(ml::warning, "Invalid device address %d\n", addr);
    throw std::runtime_error("Invalid device address");
  }

  auto baudConv = [](size_t baudrate) {
    switch (baudrate)
    {
    case 9600:
      return 0;
    case 19200:
      return 1;
    case 38400:
      return 2;
    case 57600:
      return 3;
    case 115200:
      return 4;
    }
    return 0;
  };

  Packet packet = Template();
  packet += {0x02, 0x03};
  packet += {static_cast<char>(addr), static_cast<char>(baudConv(baudrate))};

  std::string devAddrs(64, 0);
  std::string devTypes(64, 0);

  auto fullDeviceList = deviceList;
  if (201 != fullDeviceList[addr])
  {
    Message(ml::warning, "Invalid type for a device with address %d\n", addr);
    //fullDeviceList[addr] = 0;
  }

  int idx = 0;
  for (const auto& x : fullDeviceList)
  {
    Message(ml::info, "Add new device: address %d, type %d, baud %ld\n", x.first, x.second, baudrate);
    devAddrs[idx] = x.first;
    devTypes[idx] = x.second;
    idx++;
  }

  packet += devAddrs;
  packet += devTypes;

  packet.print();
  
  return packet;
}
} // namespace LocalDevice

//-------------------------------------------------------------------------------------------------
namespace Device
{
Packet Template(size_t addr)
{
  R3ms::Packet packet;
  packet.Header().Route = 0x03;
  packet += {static_cast<char>(addr)};
  return packet;
}

Packet PollEventCounters_0x20_0x25(size_t addr)
{
  R3ms::Packet packet = Template(addr);
  packet += {0x20, 0x25};
  return packet;
}
} // namespace Device

//-------------------------------------------------------------------------------------------------
} // namespace Commands
} // namespace R3ms

//-------------------------------------------------------------------------------------------------
