/**
 * @file     osdp_link.hpp
 * @brief    OSDP link layer
 * @details  This layer ensures OSDP-data intergity.
 *  It contains algorithms for lookup valid OSDP packets in an incoming data stream.
 *  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "osdp_common.h"

#include <algorithm>
#include <functional>
#include <string>

#include <cstring>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Link
{
//-------------------------------------------------------------------------------------------------
template <size_t InternalBufferSize = 4096> class Reader
{
public:
  Reader() = default;
  virtual ~Reader() = default;

  void ParseData(const char* data, size_t size)
  {
    return ParseBufferedData(data, size);
  }

  void BindExternalParser(const std::function<void(const char* data, size_t size)>& callback)
  {
    ExternalCallback.DataAndSize = callback;
  }

  void BindExternalParser(const std::function<void(Packet&& dref)>& callback)
  {
    ExternalCallback.PacketDref = callback;
  }

private:
  struct LookupResult
  {
    int ok;
    size_t shift;
  };

  /** @brief Lookup first potential OSDP packet header
   */
  LookupResult ValidPacketHeaderLookup(const char* data, size_t size)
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

      if (IsValidPacketHeader(newHeader))
        return {1, shiftInBuffer};

      shiftInBuffer += 1;
      Message(ml::debug, "[%s] Invalid packet header [shiftInBuffer = %zu, size = %zu]\n", __PRETTY_FUNCTION__,
              shiftInBuffer, size);
      continue;
    }

    return {0, size};
  }

  /** @brief Lookup first valid OSDP packet
   */
  LookupResult ValidPacketLookup(const char* data, size_t size, int recurseCtr = 0)
  {
    if (recurseCtr > 0)
      Message(ml::trace, "[ValidPacketLookup] Recursion depth = %u\n", recurseCtr);

    if (recurseCtr > 10)
    {
      Message(ml::debug, "[ValidPacketLookup] Error. Too large recursion depth (%u)\n", recurseCtr);
      return {0, size};
    }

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
        Message(ml::debug, "[%s] Invalid packet [shiftInBuffer = %zu, size = %zu]\n", __PRETTY_FUNCTION__,
                shiftInBuffer, size);
        continue;
      }
      else
      {
        // 4. We haven't enough data. Recursively lookup next valid packet
        auto res = ValidPacketLookup(&data[shiftInBuffer + 1], size - shiftInBuffer - 1, recurseCtr + 1);
        return {res.ok, res.ok ? shiftInBuffer + 1 + res.shift : shiftInBuffer};
      }
    }

    return {0, size};
  }

  void ParseBufferedData(const char* data, size_t size)
  {
    if (!data && size)
      return;

    if (Buffer.Size + size < Buffer.MaxSize)
    {
      memcpy(&Buffer.Array[Buffer.Size], data, size);
      Buffer.Size += size;
      Message(ml::trace, "[%s] [Buffer.Size = %zu]\n", __PRETTY_FUNCTION__, Buffer.Size);
    }
    else
    {
      Message(ml::debug, "[%s] Error. Input data stream is too large [Buffer.Size = %zu]\n", __PRETTY_FUNCTION__,
              Buffer.Size);
    }

    size_t shiftInBuffer = 0;
    size_t shiftInBufferLast = 0;

    while (1)
    {
      // 1. Lookup valid OSDP packet
      auto res = ValidPacketLookup(&Buffer.Array[shiftInBuffer], Buffer.Size - shiftInBuffer);
      shiftInBuffer += res.shift;

      PrintInvalidData(&Buffer.Array[shiftInBufferLast], shiftInBuffer - shiftInBufferLast,
                       res.ok ? "invalid data~2: " : "invalid data~1: ");

      if (!res.ok)
        break;

      // 2. OSDP packet is found
      const PacketHeader* currHeader = reinterpret_cast<const PacketHeader*>(&Buffer.Array[shiftInBuffer]);
      RunExternalCallbacks(reinterpret_cast<const char*>(currHeader), currHeader->LEN);
      shiftInBuffer += currHeader->LEN;
      shiftInBufferLast = shiftInBuffer;
    }

    if (shiftInBuffer > Buffer.Size)
    {
      Message(ml::error, "Logic error: shiftInBuffer > Buffer.Size (%zu > %zu)\n", shiftInBuffer, Buffer.Size);
      Buffer.Size = 0;
      return;
    }

    Message(ml::trace, "Shift elements %zu [new_size = %zu]\n", shiftInBuffer, Buffer.Size - shiftInBuffer);
    memcpy(&Buffer.Array[0], &Buffer.Array[shiftInBuffer], Buffer.Size - shiftInBuffer);
    Buffer.Size -= shiftInBuffer;
  }

  void RunExternalCallbacks(const char* data, size_t size)
  {
    try
    {
      const PacketHeader& currHeader = *reinterpret_cast<const PacketHeader*>(data);
      size -= currHeader.CTRL.CRC ? 2 : 1;

      if (ExternalCallback.DataAndSize)
      {
        ExternalCallback.DataAndSize(data, size);
      }
      if (ExternalCallback.PacketDref)
      {
        Packet res;
        res.assign(data, size, true);
        res.CtrlPrms().In.Timestamp = GetTickCountMs();
        ExternalCallback.PacketDref(std::move(res));
      }
    }
    catch (std::exception& e)
    {
      Message(ml::error, "[%s] Parse data exception: %s\n", __PRETTY_FUNCTION__, e.what());
    }
  }

  void PrintInvalidData(char* data, size_t read_bytes, const char* prefix = "")
  {
    if (read_bytes && !(read_bytes == 1 && data[0] == 0xff))
    {
      Message(ml::io, "%s", prefix);
      for (int i = 0; i < read_bytes; i++)
      {
        Message(ml::io, "%02X ", static_cast<unsigned char>(data[i]));
      }
      Message(ml::io, "  [%zu]\n", read_bytes);
    }
  }

private:
  Reader(Reader&&) = delete;
  Reader(const Reader&) = delete;
  Reader& operator=(Reader&&) = delete;
  Reader& operator=(const Reader&) = delete;

private:
  struct
  {
    std::function<void(const char* data, size_t size)> DataAndSize = nullptr;
    std::function<void(Packet&& dref)> PacketDref = nullptr;
  } ExternalCallback;

  struct
  {
    size_t Size = 0;
    const size_t MaxSize = InternalBufferSize;
    std::array<char, InternalBufferSize> Array;
  } Buffer;
};

//-------------------------------------------------------------------------------------------------
class Writer
{
public:
  Writer() = default;
  virtual ~Writer() = default;

  void WriteData(const char* data, size_t size)
  {
    ProtectAndWrite(data, size);
  }

  void WriteData(const Packet& ref)
  {
    ref.Prepare();
    ref.lookup([&](const char* data, size_t size) {
      ProtectAndWrite(data, size);
      ;
    });
  }

  void BindExternalWriter(const std::function<void(const char* data, size_t size)>& callback)
  {
    ExternalWriterCallback = callback;
  }

private:
  Writer(Writer&&) = delete;
  Writer(const Writer&) = delete;
  Writer& operator=(Writer&&) = delete;
  Writer& operator=(const Writer&) = delete;

  std::string FullOutData;

  void ProtectAndWrite(const char* data, size_t size)
  {
    if (!ExternalWriterCallback)
      return;

    const char prefix = 0xFF;
    const PacketHeader& header = *reinterpret_cast<const PacketHeader*>(data);
    struct
    {
      char data[2];
      size_t size;
    } trailer;

    if (header.CTRL.CRC)
    {
      trailer.size = 2;
      auto res = CalculatePacketCrc16(data, size);
      memcpy(trailer.data, &res, trailer.size);
    }
    else
    {
      trailer.size = 1;
      auto res = CalculatePacketChecksum(data, size);
      memcpy(trailer.data, &res, trailer.size);
    }

    FullOutData.clear();
    FullOutData += prefix;
    FullOutData += {data, size};
    FullOutData += {trailer.data, trailer.size};

    ExternalWriterCallback(FullOutData.data(), FullOutData.size());
  }

private:
  std::function<void(const char* data, size_t size)> ExternalWriterCallback = nullptr;
};

//-------------------------------------------------------------------------------------------------
} // namespace Link
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
