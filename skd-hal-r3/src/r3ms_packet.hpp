/**
 * @file     r3ms_packet.h
 * @brief    R3 packet class
 * @details  Copyright (c) 2019-2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "runtime/task_config.h"

#include <stdexcept>
#include <string>

#include <cinttypes>
#include <cstring>

//-------------------------------------------------------------------------------------------------
namespace R3ms
{

namespace Type
{
struct Command
{
  unsigned char Code : 6;
  unsigned char IsReply : 1;
  unsigned char Error : 1;
};
static_assert(sizeof(Command) == 1, "Invalid Block Size");
static_assert(std::is_trivially_copyable<Command>::value, "Invalid object type");
} // namespace Type

//-------------------------------------------------------------------------------------------------
#pragma pack(push, 1)
struct PacketHeader
{
  unsigned char Route;
};
#pragma pack(pop)

//-------------------------------------------------------------------------------------------------
class BasePacket : protected std::string
{
public:
  struct ControlParameters
  {
    /** @brief Request/reply identifier */
    uint32_t SeqNo;

    struct
    {
      /** @brief The number of send packet retries */
      size_t RetryCounter;

      /** @brief Do not replace this packet */
      bool Force;

      /** @brief Periodically poll packet (it can be replaced) */
      bool Poll;
    } Out;

    struct
    {
      /** @brief The request code for replies */
      unsigned char RequestCode;

      /** @brief The packet from a concurrent master controller */
      bool FromConcurrentMaster;

      /** @brief The input packet timestamp */
      uint64_t Timestamp;
    } In;
  };

  struct _PacketHeader : public PacketHeader
  {
    ;
  };

  static_assert(std::is_trivially_copyable<ControlParameters>::value, "Potential logic error");
  static_assert(std::is_trivially_copyable<_PacketHeader>::value, "Potential logic error");

public:
  /** @brief Reserve memory and init the packet header
   */
  BasePacket()
  {
    std::string::reserve(InitialReserve);
    std::string::resize(sizeof(_PacketHeader), 0x00);
    Prepare();
    CtrlPrms().SeqNo = ++RootEntry::Instance()->UserData.CommonSeq;
  }

  BasePacket(BasePacket&& dref)
  {
    std::string::swap(dref);
    CtrlPrmsData = dref.CtrlPrmsData;
  }

  BasePacket& operator=(BasePacket&& dref)
  {
    if (this == &dref)
      return *this;

    std::string::swap(dref);
    CtrlPrmsData = dref.CtrlPrmsData;
    return *this;
  }

  BasePacket(const BasePacket& ref)
  {
    std::string::assign(ref);
    CtrlPrmsData = ref.CtrlPrmsData;
  }

  BasePacket& operator=(const BasePacket& ref)
  {
    if (this == &ref)
      return *this;

    std::string::assign(ref);
    CtrlPrmsData = ref.CtrlPrmsData;
    return *this;
  }

  ~BasePacket() = default;

  /** @brief Enable base class methods
   */
  using std::string::append;
  using std::string::size;
  using std::string::operator+=;

  /** @brief Replace the packet contents from an external byte array
   */
  BasePacket& assign(const char* data, size_t size, bool withHeader = false)
  {
    if (withHeader)
    {
      if (size < sizeof(_PacketHeader))
      {
        throw std::logic_error("[BasePacket::assign] Invalid packet size");
      }
      std::string::assign(data, size);
    }
    else
    {
      std::string::reserve(sizeof(_PacketHeader) + size + 1);
      std::string::resize(sizeof(_PacketHeader), 0x00);
      std::string::append(data, size);
      Prepare();
    }

    return *this;
  }

  /** @brief Replace the packet contents from an external string
   */
  BasePacket& assign(const std::string& in, bool withHeader = false)
  {
    return assign(in.data(), in.size(), withHeader);
  }

  inline explicit operator bool() const
  {
    return std::string::size() > sizeof(_PacketHeader);
  }

  bool operator==(BasePacket& ref) const
  {
    size_t size = std::string::size();

    if (ref.size() != size)
      return false;
    if (0 != memcmp(ref.data(), std::string::data(), size))
      return false;
    return true;
  }

  inline void Prepare() const
  {
    ;
  }

  inline bool IsMarker() const
  {
    return std::string::size() == 2 && std::string::data()[0] != 0 && std::string::data()[1] == 0;
  }

  inline _PacketHeader& Header()
  {
    return *reinterpret_cast<_PacketHeader*>(const_cast<value_type*>(std::string::data()));
  }

  inline const _PacketHeader& Header() const
  {
    return *reinterpret_cast<const _PacketHeader*>(std::string::data());
  }

  inline ControlParameters& CtrlPrms()
  {
    return CtrlPrmsData;
  }

  inline const ControlParameters& CtrlPrms() const
  {
    return CtrlPrmsData;
  }

  void print() const
  {
    for (unsigned char x : *this)
    {
      printf("%02X ", x);
    }
    printf(" | ctrlprms(seq = %" PRIu32 ")\n", CtrlPrmsData.SeqNo);
  }

  template <typename _T> auto lookup(_T __t) const -> decltype(__t(std::string::c_str(), std::string::size()))
  {
    return __t(std::string::c_str(), std::string::size());
  }

private:
  ControlParameters CtrlPrmsData = {};
  const size_t InitialReserve = 150;
};

class ProtectedPacket : public BasePacket
{
public:
  const_iterator begin() const
  {
    return std::string::begin() + sizeof(_PacketHeader);
  }

  const_iterator end() const
  {
    return std::string::end();
  }

  inline unsigned char& operator[](size_t idx)
  {
    unsigned char* value = reinterpret_cast<unsigned char*>(&std::string::operator[](idx + sizeof(_PacketHeader)));
    return *value;
  }

  inline const unsigned char& operator[](size_t idx) const
  {
    const unsigned char* value =
        reinterpret_cast<const unsigned char*>(&std::string::operator[](idx + sizeof(_PacketHeader)));
    return *value;
  }
};

class NotEncryptedPacket : public ProtectedPacket
{
public:
  inline unsigned char ADDR() const
  {
    if (Header().Route == 0x03)
      return operator[](0);

    return 0;
  }

  inline const unsigned char* DATA() const
  {
    return &operator[](ExtendedHeaderSize());
  }

  inline unsigned char DATA(size_t idx) const
  {
    return DATA()[idx];
  }

  inline size_t SizeofDATA() const
  {
    return std::string::size() - sizeof(_PacketHeader) - ExtendedHeaderSize();
  }

  inline const Type::Command& FUN(int idx = -1) const
  {
    if (idx < 0)
      idx = ExtendedHeaderSize();

    return reinterpret_cast<const Type::Command&>(operator[](idx));
  }

  inline explicit operator bool() const
  {
    return std::string::size() > sizeof(_PacketHeader) + ExtendedHeaderSize();
  }

protected:
  int ExtendedHeaderSize() const
  {
    int shift = 0;
    switch (Header().Route)
    {
    case 0x01:
      shift = 0;
      break;
    case 0x03:
      shift = 1; // skip the address field
      break;
    }
    return shift;
  }
}; // namespace R3ms

using Packet = NotEncryptedPacket;

//-------------------------------------------------------------------------------------------------
} // namespace R3ms

//-------------------------------------------------------------------------------------------------
