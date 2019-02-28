/**
 * @file     osdp_common.h
 * @brief    OSDP common types and functions
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include <functional>
#include <string>
#include <type_traits>

#include <cstddef>
#include <cstdint>
#include <cstring>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{

//-------------------------------------------------------------------------------------------------
uint8_t CalculatePacketChecksum(const void* data, std::size_t size);
uint16_t CalculatePacketCrc16(const void* data, std::size_t size);

int CheckPacketIntegrity(const void* data, std::size_t size);
int IsValidPacketHeader(const void* data);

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
constexpr uint8_t PacketMarker = 0x53;
constexpr size_t MinPacketSize = 7;
constexpr size_t MaxPacketSize = 1440;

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
template <typename _T_To, typename _T_Who> inline void BindInput(_T_To& _To, _T_Who& _Who)
{
  _To.BindExternalParser(std::bind(&_T_Who::ParseData, &_Who, std::placeholders::_1, std::placeholders::_2));
}

template <typename _T_To, typename _T_Who> inline void BindOutput(_T_To& _To, _T_Who& _Who)
{
  _To.BindExternalWriter(std::bind(&_T_Who::WriteData, &_Who, std::placeholders::_1, std::placeholders::_2));
}

//-------------------------------------------------------------------------------------------------
class BasePacket : protected std::string
{
public:
  struct ControlParameters
  {
    int unused;
  };
  static_assert(std::is_trivially_copyable<ControlParameters>::value, "Potential logic error");

  struct _PacketHeader : public PacketHeader
  {
  private:
    using PacketHeader::LEN;
    using PacketHeader::SOM;
  };

public:
  /* @brief Reserve memory and init packet header
   */
  BasePacket()
  {
    std::string::reserve(InitialReserve);
    std::string::resize(sizeof(_PacketHeader), 0x00);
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

  /* @brief Enable base class methods
   */
  using std::string::size;
  using std::string::append;
  using std::string::operator+=;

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

  void print()
  {
    for (auto x : *this)
    {
      printf("%02X ", x);
    }
    printf(" | ctrlprms(unused = %d)\n", CtrlPrmsData.unused);
  }

  template <typename _T> auto lookup(_T __t) -> decltype(__t(std::string::c_str(), std::string::size()))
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
};

using Packet = ProtectedPacket;

//-------------------------------------------------------------------------------------------------
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
