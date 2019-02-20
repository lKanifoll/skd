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
    return ParseBufferedData(data, size);
  }

private:
  struct LookupResult
  {
    int ok;
    size_t shift;
  };

  /* @brief Lookup first potential OSDP packet header
   */
  LookupResult ValidPacketHeaderLookup(const char* data, std::size_t size)
  {
    if (!data || !size)
      return {0, 0};

    size_t shiftInBuffer = 0;

    while (shiftInBuffer < size)
    {
      auto PacketMarkerItr = std::find(&data[shiftInBuffer], &data[size + 1], PacketMarker);
      auto PackerMarkerShift = PacketMarkerItr - &data[shiftInBuffer];

      shiftInBuffer += PackerMarkerShift;

      if (shiftInBuffer >= size)
        return {0, size};

      auto actualBufferSize = size - shiftInBuffer;
      const PacketHeader* newHeader = reinterpret_cast<const PacketHeader*>(PacketMarkerItr);

      if (actualBufferSize < sizeof(PacketHeader))
        return {0, shiftInBuffer};

      if (0 == IsValidPacketHeader(newHeader))
        return {1, shiftInBuffer};

      shiftInBuffer += 1;
      PDEBUG("[%s] Invalid packet header [shiftInBuffer = %lu, size = %lu]\n", __PRETTY_FUNCTION__, shiftInBuffer,
             size);
      continue;
    }

    return {0, shiftInBuffer};
  }

  /* @brief Lookup first valid OSDP packet
   */
  LookupResult ValidPacketLookup(const char* data, std::size_t size, int recurseCtr = 0)
  {
    if (recurseCtr > 0)
      PDEBUG("[ValidPacketLookup] recurseCtr = %u\n", recurseCtr);
    if (recurseCtr > 10)
      return {0, 0};

    if (!data || !size)
      return {0, 0};

    size_t shiftInBuffer = 0;

    while (shiftInBuffer < size)
    {
      // 1. Lookup valid OSDP packet header
      size_t actualBufferSize = size - shiftInBuffer;
      auto res = ValidPacketHeaderLookup(&data[shiftInBuffer], actualBufferSize);

      if (!res.ok)
        return {0, shiftInBuffer + res.shift};

      // 2. OSDP header is found
      shiftInBuffer += res.shift;
      actualBufferSize = size - shiftInBuffer;
      const PacketHeader* currHeader = reinterpret_cast<const PacketHeader*>(&data[shiftInBuffer]);
      if (currHeader->LEN <= actualBufferSize)
      {
        // 3. We have enough data. Check the packet integrity
        if (0 == CheckPacketIntegrity(currHeader, currHeader->LEN))
          return {1, shiftInBuffer};

        shiftInBuffer += 1;
        PDEBUG("[%s] Invalid packet [shiftInBuffer = %lu, size = %lu]\n", __PRETTY_FUNCTION__, shiftInBuffer, size);
        continue;
      }
      else
      {
        // 4. We haven't enough data. Recursively lookup next valid packet
        auto res = ValidPacketLookup(&data[shiftInBuffer + 1], size - shiftInBuffer - 1, recurseCtr + 1);
        return {res.ok, res.ok ? shiftInBuffer + 1 + res.shift : shiftInBuffer};
      }
    }

    return {0, shiftInBuffer};
  }

  void ParseBufferedData(const char* data, std::size_t size)
  {
    if (!data && size)
      return;

    if (Buffer.Size + size < Buffer.MaxSize)
    {
      memcpy(&Buffer.Array[Buffer.Size], data, size);
      Buffer.Size += size;
      PDEBUG("[%s] [Buffer.Size = %lu]\n", __PRETTY_FUNCTION__, Buffer.Size);
    }

    size_t shiftInBuffer = 0;

    while (1)
    {
      PDEBUG(">1 shiftInBuffer = %lu\n", shiftInBuffer);
      // 1. Lookup valid OSDP packet
      auto res = ValidPacketLookup(&Buffer.Array[shiftInBuffer], Buffer.Size - shiftInBuffer);
      shiftInBuffer += res.shift;

      if (!res.ok)
        break;

      // 2. OSDP packet is found
      const PacketHeader* currHeader = reinterpret_cast<const PacketHeader*>(&Buffer.Array[shiftInBuffer]);
      if (ExternalParserCallback)
        ExternalParserCallback(reinterpret_cast<const char*>(currHeader), currHeader->LEN);
      PDEBUG("Ok\n");
      shiftInBuffer += currHeader->LEN;
    }

    if (shiftInBuffer > Buffer.Size)
    {
      PDEBUG("Logic error: shiftInBuffer > Buffer.Size (%lu > %lu)\n", shiftInBuffer, Buffer.Size);
      Buffer.Size = 0;
      return;
    }

    PDEBUG("Shift elements %lu [new_size = %lu]\n", shiftInBuffer, Buffer.Size - shiftInBuffer);
    memcpy(&Buffer.Array[0], &Buffer.Array[shiftInBuffer], Buffer.Size - shiftInBuffer);
    Buffer.Size -= shiftInBuffer;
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
#define MAX_BUFFER_SIZE (2 * MaxPacketSize)
    size_t Size = 0;
    const size_t MaxSize = MAX_BUFFER_SIZE;
    std::array<char, MAX_BUFFER_SIZE> Array;
#undef MAX_BUFFER_SIZE
  } Buffer;
};

//-------------------------------------------------------------------------------------------------
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
