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
#include <list>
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

  void ParseBufferedDataWithoutRecurse(const char* data, size_t size)
  {
    if (!data && size)
      return;

    size_t shiftInBuffer = 0;
    size_t LastBufferSize = Buffer.Size;

    // Clean cached values if the buffer is emptied
    if (0 == LastBufferSize)
    {
      SearchCache.ValidHeaders.clear();
      SearchCache.BufferShift = 0;
    }

    // Add new bytes into the end of the buffer
    if (Buffer.Size + size < Buffer.MaxSize)
    {
      memcpy(&Buffer.Array[Buffer.Size], data, size);
      Buffer.Size += size;
    }
    else
    {
      Buffer.Size = 0;
    }

    while (Buffer.Size > SearchCache.BufferShift)
    {
      // 1. Lookup valid OSDP packet headers
      auto res = ValidPacketHeaderLookup(&Buffer.Array[SearchCache.BufferShift], Buffer.Size - SearchCache.BufferShift);

      SearchCache.BufferShift += res.shift;

      if (res.ok)
      {
        const PacketHeader* currHeader = reinterpret_cast<const PacketHeader*>(&Buffer.Array[SearchCache.BufferShift]);
        SearchCache.ValidHeaders.push_back({SearchCache.BufferShift, currHeader->LEN});
        if (Buffer.Size > SearchCache.BufferShift)
        {
          SearchCache.BufferShift += 1;
        }
        else
        {
          break;
        }
      }
      else if (!res.shift)
      {
        break;
      }
    }

    // Check the earlier found headers
    if (1)
    {
      auto itr = SearchCache.ValidHeaders.begin();
      while (itr != SearchCache.ValidHeaders.end())
      {
        auto& x = *itr;
        // If the buffer contains needed quantity of data
        if (x.Shift + x.Size <= Buffer.Size)
        {
          // Check the packet integrity
          auto res = CheckPacketIntegrity(&Buffer.Array[x.Shift], x.Size);

          if (0 == res)
          {
            // OSDP packet is found. Run the external callback
            RunExternalCallbacks(&Buffer.Array[x.Shift], x.Size);
            SearchCache.BufferShift = x.Shift + x.Size;
            shiftInBuffer = SearchCache.BufferShift;
          }

          itr = SearchCache.ValidHeaders.erase(itr);
        }
        else
        {
          break;
        }
      }
    }

    if (SearchCache.BufferShift > Buffer.Size)
    {
      Buffer.Size = 0;
      return;
    }

    memcpy(&Buffer.Array[0], &Buffer.Array[shiftInBuffer], Buffer.Size - shiftInBuffer);
    Buffer.Size -= shiftInBuffer;

    // Delete invalid headers
    if (1)
    {
      auto itr = SearchCache.ValidHeaders.begin();
      while (itr != SearchCache.ValidHeaders.end())
      {
        auto& x = *itr;
        x.Shift -= SearchCache.BufferShift;

        if ((x.Shift < 0) || (x.Size <= 0))
        {
          itr = SearchCache.ValidHeaders.erase(itr);
        }
        else
        {
          itr++;
        }
      }
      SearchCache.BufferShift -= SearchCache.BufferShift;
    }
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

        // Temporary patch for old versions of STM32 firmware
        if (0x80 == res.Header().ADDR)
          res.Header().ADDR = Osdp::InternalProxyAddress | 0x80;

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
  __disallow_copy_and_move(Reader);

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

  // Search cache for the non-recursive search
  struct
  {
    struct Params
    {
      int Shift;
      int Size;
    };
    std::list<Params> ValidHeaders;
    int BufferShift;

  } SearchCache = {};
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

  void WriteData(const Packet& _ref)
  {
    // Temporary patch for old versions of STM32 firmware
    Packet ref = _ref;
    if (Osdp::InternalProxyAddress == ref.Header().ADDR)
      ref.Header().ADDR = 0x00;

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
  __disallow_copy_and_move(Writer);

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

struct Test
{
  void Run()
  {
    ReaderTest1();
    ReaderTest2();
  }

  void ReaderTest1()
  {
    Message(ml::error, "----- Run ReaderTest1 ------\n");

    Osdp::Link::Reader<10000> reader;
    Osdp::Link::Writer writer;

    reader.BindExternalParser([](Packet&& packet) {
      packet.print();
      return;
    });

    writer.BindExternalWriter([&](const char* data, size_t size) {
      reader.ParseData(data, size);
      return;
    });

    Packet input;
    input.Header().ADDR = 4;
    input += {(char)0xFF, 0x53, 0x53, 0x53, 0x53, 0x53,       0x04, 0x5D, 0x00, 0x00, (char)0xFF, 0x53, 0x53,
              0x53,       0x00, 0x53, 0x53, 0x53, 0x53,       0x53, 0x53, 0x53, 0x53, 0x53,       0x53, 0x00,
              0x53,       0x53, 0x53, 0x53, 0x53, 0x00,       0x0D, 0x01, 0x02, 0x53, 0x53,       0x53, 0x53,
              0x53,       0x04, 0x5D, 0x00, 0x00, (char)0xFF, 0x53, 0x00, 0x53, 0x53, 0x53,       0x53, 0x53,
              0x53,       0x53, 0x53, 0x53, 0x53, 0x53,       0x53, 0x53, 0x53, 0x53, 0x53,       0x00, 0x53,
              0x53,       0x53, 0x53, 0x00, 0x53, 0x53,       0x53, 0x53, 0x53, 0x53, 0x53,       0x53, 0x53,
              0x53,       0x04, 0x5D, 0x00, 0x00, (char)0xFF, 0x53, 0x53, 0x53, 0x53, 0x53,       0x53, 0x53,
              0x53,       0x53, 0x53, 0x53, 0x53, 0x53,       0x04, 0x5D, 0x00, 0x00, (char)0xFF, 0x53, 0x53,
              0x00,       0x53, 0x53, 0x53, 0x00, 0x53,       0x53, 0x53, 0x53, 0x0E, 0x3A};

    writer.WriteData(input);
  }

  void ReaderTest2()
  {
    Message(ml::error, "----- Run ReaderTest2 ------\n");

    Osdp::Link::Reader<10000> reader;
    Osdp::Link::Writer writer;

    reader.BindExternalParser([](Packet&& packet) {
      packet.print();
      return;
    });

    writer.BindExternalWriter([&](const char* data, size_t size) {
      for (int i = 0; i < size; i++)
        reader.ParseData(&data[i], 1);
      return;
    });

    Packet input;
    input.Header().ADDR = 4;
    input += {(char)0xFF, 0x53, 0x53, 0x53, 0x53, 0x53,       0x04, 0x5D, 0x00, 0x00, (char)0xFF, 0x53, 0x53,
              0x53,       0x00, 0x53, 0x53, 0x53, 0x53,       0x53, 0x53, 0x53, 0x53, 0x53,       0x53, 0x00,
              0x53,       0x53, 0x53, 0x53, 0x53, 0x00,       0x0D, 0x01, 0x02, 0x53, 0x53,       0x53, 0x53,
              0x53,       0x04, 0x5D, 0x00, 0x00, (char)0xFF, 0x53, 0x00, 0x53, 0x53, 0x53,       0x53, 0x53,
              0x53,       0x53, 0x53, 0x53, 0x53, 0x53,       0x53, 0x53, 0x53, 0x53, 0x53,       0x00, 0x53,
              0x53,       0x53, 0x53, 0x00, 0x53, 0x53,       0x53, 0x53, 0x53, 0x53, 0x53,       0x53, 0x53,
              0x53,       0x04, 0x5D, 0x00, 0x00, (char)0xFF, 0x53, 0x53, 0x53, 0x53, 0x53,       0x53, 0x53,
              0x53,       0x53, 0x53, 0x53, 0x53, 0x53,       0x04, 0x5D, 0x00, 0x00, (char)0xFF, 0x53, 0x53,
              0x00,       0x53, 0x53, 0x53, 0x00, 0x53,       0x53, 0x53, 0x53, 0x0E, 0x3A};

    writer.WriteData(input);
  }
};

//-------------------------------------------------------------------------------------------------
} // namespace Link
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
