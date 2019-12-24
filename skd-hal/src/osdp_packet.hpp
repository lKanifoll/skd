/**
 * @file     osdp_packet.h
 * @brief    OSDP packet class
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include <stdexcept>
#include <string>

#include <cstring>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
//-------------------------------------------------------------------------------------------------
namespace Type
{
struct Ctrl
{
  unsigned char SQN : 2;
  unsigned char CRC : 1;
  unsigned char SCB : 1;
};
static_assert(sizeof(Ctrl) == 1, "Invalid Block Size");
static_assert(std::is_trivially_copyable<Ctrl>::value, "Invalid object type");
} // namespace Type

//-------------------------------------------------------------------------------------------------
#pragma pack(push, 1)
struct PacketHeader
{
  unsigned char SOM;
  unsigned char ADDR;
  unsigned short LEN;
  Type::Ctrl CTRL;
};
#pragma pack(pop)

//-------------------------------------------------------------------------------------------------
class BasePacket : protected std::string
{
public:
  struct ControlParameters
  {
    /**
     * @brief No flow control attribute
     * @details It is true, when an incoming OSDP packet is not a reply on the last send packet or
     *  when outcoming OSDP packet should be send without acknowledgement
     */
    bool OutOfFlow;

    struct
    {
      /** @brief The number of send packet retries */
      size_t RetryCounter;

      /** @brief Do not replace this packet */
      bool Force;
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
  private:
    using PacketHeader::LEN;
    using PacketHeader::SOM;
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
    auto* header = reinterpret_cast<PacketHeader*>(const_cast<value_type*>(std::string::data()));
    header->SOM = 0x53;
    header->LEN = std::string::size() + (header->CTRL.CRC ? 2 : 1);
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
    printf(" | ctrlprms(oof = %d, rc = %02X)\n", CtrlPrmsData.OutOfFlow, CtrlPrmsData.In.RequestCode);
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
  inline unsigned char CMND() const
  {
    return operator[](0);
  }

  inline unsigned char REPLY() const
  {
    return operator[](0);
  }

  inline unsigned char DATA(size_t idx) const
  {
    return operator[](1 + idx);
  }

  inline const unsigned char* DATA() const
  {
    return &operator[](1);
  }

  inline size_t SizeofDATA() const
  {
    return std::string::size() - sizeof(_PacketHeader) - 1;
  }
};

using Packet = NotEncryptedPacket;

//-------------------------------------------------------------------------------------------------
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
