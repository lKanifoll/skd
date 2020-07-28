/**
 * @file     r3ms_media.hpp
 * @brief    Media layer
 * @details  .
 *  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "r3ms_common.h"

#include <algorithm>
#include <functional>
#include <list>
#include <string>

#include <cstring>

//-------------------------------------------------------------------------------------------------
namespace R3ms
{

namespace Media
{
//-------------------------------------------------------------------------------------------------
class Base
{
public:
  Base() = default;
  virtual ~Base() = default;

protected:
  static const char StartByte = 0x7E;
  static const char StopByte = 0x3E;
  static const char StartByteEscp = 0x7D;
  static const char StopByteEscp = 0x3D;

  struct
  {
    bool IncomingPacketReceived;
    unsigned char LastInputMode;
    unsigned char LastInputModeEx;

    bool IsSeqNoByUsb()
    {
      return LastInputMode & (1 << 5);
    }
  } State = {};

private:
  __disallow_copy_and_move(Base);
};

//-------------------------------------------------------------------------------------------------
template <size_t InternalBufferSize = 4096> class Reader : protected virtual Base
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
  inline char DecodeByte(char a)
  {
    return (~a & 0x20) | (a & ~0x20);
  }

  size_t DecodeBuffer(const void* src, void* dst, size_t sizeofSrc, size_t maxSize)
  {
    if (!src || !dst || maxSize < 2)
      return 0;

    const unsigned char* srcBuf = (const unsigned char*)src;
    unsigned char* dstBuf = (unsigned char*)dst;

    size_t srcIdx = 0;
    size_t dstIdx = 0;

    while (dstIdx < maxSize - 2)
    {
      switch (srcBuf[srcIdx])
      {
      case StartByte:
      case StopByte:
        break;

      case StartByteEscp:
      case StopByteEscp:
        dstBuf[dstIdx++] = DecodeByte(srcBuf[++srcIdx]);
        break;

      default:
        dstBuf[dstIdx++] = srcBuf[srcIdx];
        break;
      }

      if (++srcIdx >= sizeofSrc)
      {
        return dstIdx;
      }
    }

    return 0;
  }

  void ParseBufferedData(const char* data, size_t size)
  {
    if (!data && size)
      return;

    if (size != 64)
    {
      Message(ml::debug, "Error. Input data length is invalid\n", size);
      return;
    }

    State.IncomingPacketReceived = true;
    State.LastInputMode = data[0];
    State.LastInputModeEx = data[1];

    const int sizeofHeaderFlags = 2;
    data += sizeofHeaderFlags;
    size -= sizeofHeaderFlags;

    if (Buffer.Size + size < Buffer.MaxSize)
    {
      memcpy(&Buffer.Array[Buffer.Size], data, size);
      Buffer.Size += size;
      Message(ml::trace, "[%s] [Buffer.Size = %zu]\n", __PRETTY_FUNCTION__, Buffer.Size);
    }
    else
    {
      Message(ml::debug, "Error. Input data stream is too large [Buffer.Size = %zu]\n", Buffer.Size);
      Buffer.Size = 0;
    }

    size_t shiftInBuffer = 0;

    for (int begin = 0; begin < Buffer.Size; begin++)
    {
      if (Buffer.Array[begin] == StartByte)
      {
        int end = begin + 1;
        for (; end < Buffer.Size; end++)
        {
          if (Buffer.Array[end] == StartByte)
          {
            Message(ml::debug, "Error. Input data stream is corrupted\n");
            break;
          }

          if (Buffer.Array[end] == StopByte)
          {
            auto srcLen = end - begin + 1;
            auto msgLen = DecodeBuffer(&Buffer.Array[begin], &Buffer.DecodeArray[0], srcLen, Buffer.DecodeArray.size());

            if (msgLen)
            {
              RunExternalCallbacks(&Buffer.DecodeArray[0], msgLen);
              shiftInBuffer = end + 1;
            }
            else
            {
              Message(ml::debug, "Error. Input data stream is corrupted\n");
            }
            break;
          }
        }
        begin = end - 1;
      }
      else
      {
        shiftInBuffer = begin + 1;
      }
    }

    Message(ml::trace, "Shift elements %zu [new_size = %zu]\n", shiftInBuffer, Buffer.Size - shiftInBuffer);
    memcpy(&Buffer.Array[0], &Buffer.Array[shiftInBuffer], Buffer.Size - shiftInBuffer);
    Buffer.Size -= shiftInBuffer;
  }

  void RunExternalCallbacks(const char* data, size_t size)
  {
    try
    {
      if (ExternalCallback.DataAndSize)
      {
        ExternalCallback.DataAndSize(data, size);
      }
      if (ExternalCallback.PacketDref)
      {
        Packet res;
        if (State.IsSeqNoByUsb())
        {
          uint32_t SeqNo = *reinterpret_cast<const uint32_t*>(data);
          data += sizeof(SeqNo);
          size -= sizeof(SeqNo);
          res.assign(data, size, true);
          res.CtrlPrms().SeqNo = SeqNo;
        }
        else
        {
          res.assign(data, size, true);
          res.CtrlPrms().SeqNo = 0;
        }
        res.CtrlPrms().In.Timestamp = GetTickCountMs();
        ExternalCallback.PacketDref(std::move(res));
      }
    }
    catch (std::exception& e)
    {
      Message(ml::error, "[%s] Parse data exception: %s\n", __PRETTY_FUNCTION__, e.what());
      PrintBufferedData(data, size + 2, "invalid data~4: ");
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
    std::array<char, InternalBufferSize> DecodeArray;
  } Buffer;
};

//-------------------------------------------------------------------------------------------------
class Writer : protected virtual Base
{
public:
  Writer() = default;
  virtual ~Writer() = default;

  void WriteData(Packet& ref)
  {
    if (!ExternalWriterCallback)
      return;

    if (FullOutData.capacity() < ref.size() * 2)
      FullOutData.reserve(ref.size() * 2);

    if (PreparedData.capacity() < ref.size() * 2)
      PreparedData.reserve(ref.size() * 2);

    while (!State.IncomingPacketReceived)
    {
      std::this_thread::sleep_for(std::chrono::milliseconds(10));
    }

    char* data = const_cast<char*>(PreparedData.data());
    size_t size = 0;

    if (State.IsSeqNoByUsb())
    {
      uint32_t SeqNo = ref.CtrlPrms().SeqNo;
      memcpy(data, &SeqNo, sizeof(SeqNo));
      data += sizeof(SeqNo);
      size += sizeof(SeqNo);
    }

    ref.Prepare();
    ref.lookup([&data, &size, this](const char* _data, size_t _size) {
      memcpy(data, _data, _size);
      size += _size;
    });

    auto outLen =
        EncodeBuffer(PreparedData.data(), const_cast<char*>(FullOutData.data()), size, FullOutData.capacity());

    ExternalWriterCallback(FullOutData.data(), outLen);
  }

  void BindExternalWriter(const std::function<void(const char* data, size_t size)>& callback)
  {
    ExternalWriterCallback = callback;
  }

private:
  __disallow_copy_and_move(Writer);

  std::string PreparedData;
  std::string FullOutData;

  inline char EncodeByte(char a)
  {
    return (~a & 0x20) | (a & ~0x20);
  }

  size_t EncodeBuffer(const void* src, void* dst, size_t sizeofSrc, size_t maxSize)
  {
    if (!src || !dst || maxSize < 2)
      return 0;

    const unsigned char* srcBuf = (const unsigned char*)src;
    unsigned char* dstBuf = (unsigned char*)dst;

    size_t srcIdx = 0;
    size_t dstIdx = 0;

    dstBuf[dstIdx++] = StartByte;

    while (dstIdx < maxSize - 2)
    {
      switch (srcBuf[srcIdx])
      {
      case StartByte:
      case StartByteEscp:
        dstBuf[dstIdx++] = StartByteEscp;
        dstBuf[dstIdx++] = EncodeByte(srcBuf[srcIdx]);
        break;

      case StopByte:
      case StopByteEscp:
        dstBuf[dstIdx++] = StopByteEscp;
        dstBuf[dstIdx++] = EncodeByte(srcBuf[srcIdx]);
        break;

      default:
        dstBuf[dstIdx++] = srcBuf[srcIdx];
        break;
      }

      if (++srcIdx >= sizeofSrc)
      {
        dstBuf[dstIdx++] = StopByte;
        return dstIdx;
      }
    }

    return 0;
  }

private:
  std::function<void(const char* data, size_t size)> ExternalWriterCallback = nullptr;
};

//-------------------------------------------------------------------------------------------------
template <size_t InternalBufferSize = 4096>
class Common
  : public Reader<InternalBufferSize>
  , public Writer
{
public:
  Common() = default;
  virtual ~Common() = default;

private:
  __disallow_copy_and_move(Common);
};

//-------------------------------------------------------------------------------------------------
} // namespace Media
} // namespace R3ms

//-------------------------------------------------------------------------------------------------
