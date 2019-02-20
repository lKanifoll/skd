/**
 * @file     osdp_transport.hpp
 * @brief    OSDP transport layer
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "osdp_common.h"

#include <algorithm>
#include <deque>
#include <functional>
#include <iterator>

#include <cstring>

//-------------------------------------------------------------------------------------------------
#define PDEBUG printf

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
class TransportReader
{
public:
  TransportReader() = default;
  virtual ~TransportReader() = default;

  void ParseData(const char* data, std::size_t size)
  {
    if (!data || !size)
      return;

    if (Buffer.Size + size < Buffer.MaxSize)
    {
      memcpy(&Buffer.Array[Buffer.Size], data, size);
      Buffer.Size += size;
      PDEBUG("[%s] [Buffer.Size = %lu]\n", __PRETTY_FUNCTION__, Buffer.Size);
    }

    int shiftinBuffer = 0;

    while (1)
    {
      auto PacketMarkerItr = std::find(&Buffer.Array[shiftinBuffer], &Buffer.Array[Buffer.Size + 1], PacketMarker);
      auto PackerMarkerShift = PacketMarkerItr - &Buffer.Array[shiftinBuffer];

      shiftinBuffer += PackerMarkerShift;

      if (shiftinBuffer >= Buffer.Size)
      {
        Buffer.Size = 0;
        shiftinBuffer = 0;
        break;
      }

      auto actualBufferSize = Buffer.Size - shiftinBuffer;
      const PacketHead* newHeader = reinterpret_cast<const PacketHead*>(PacketMarkerItr);

      if (actualBufferSize >= sizeof(PacketHead))
      {
        if (newHeader->LEN > sizeof(PacketHead) && newHeader->LEN <= MaxPacketSize)
        {
          if (actualBufferSize >= newHeader->LEN)
          {
            if (0 == CheckPacketIntegrity(PacketMarkerItr, newHeader->LEN))
            {
              PDEBUG("Ok\n");
              if (ExternalParserCallback)
                ExternalParserCallback(PacketMarkerItr, newHeader->LEN);

              shiftinBuffer += newHeader->LEN;
            }
            else
            {
              shiftinBuffer += 1;
              PDEBUG("[%s] Invalid packet [shiftinBuffer = %d, Buffer.Size = %lu]\n", __PRETTY_FUNCTION__,
                     shiftinBuffer, Buffer.Size);
            }
          }
          else
          {
            break;
          }
        }
        else
        {
          shiftinBuffer += 1;
          PDEBUG("[%s] Invalid packet [shiftinBuffer = %d, Buffer.Size = %lu]\n", __PRETTY_FUNCTION__, shiftinBuffer,
                 Buffer.Size);
        }
      }
      else
      {
        break;
      }
    }

    memcpy(&Buffer.Array[0], &Buffer.Array[shiftinBuffer], Buffer.Size - shiftinBuffer);
    Buffer.Size -= shiftinBuffer;
  }

  void BindExternalParser(const std::function<void(const char* data, std::size_t size)>& callback)
  {
    ExternalParserCallback = callback;
  }

private:
  TransportReader(TransportReader&&) = delete;
  TransportReader(const TransportReader&) = delete;
  TransportReader& operator=(TransportReader&&) = delete;
  TransportReader& operator=(const TransportReader&) = delete;

private:
  std::function<void(const char* data, size_t size)> ExternalParserCallback = nullptr;
  std::deque<char> inputBuffer;

  struct
  {
    size_t Size = 0;
#define MAX_SIZE 4096
    const size_t MaxSize = MAX_SIZE;
    std::array<char, MAX_SIZE> Array;
  } Buffer;
};
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
