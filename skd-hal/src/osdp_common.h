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
struct PacketHeader
{
  unsigned char SOM;
  unsigned char ADDR;
  unsigned short LEN;
  Type::Ctrl CTRL;
};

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
class Packet
{
public:
  struct ControlParameters
  {
    int unused;
  };
  static_assert(std::is_trivially_copyable<ControlParameters>::value, "Potential logic error");

public:
  explicit Packet(const void* data = 0, size_t size = 0)
  {
    try
    {
      fill(data, size);
    }
    catch (...)
    {
      Destroy();
      throw;
    }
  }

  Packet(Packet&& dref)
  {
    Data = dref.Data;
    SizeofData = dref.SizeofData;
    CtrlPrmsData = dref.CtrlPrmsData;

    dref.Data = nullptr;
    dref.SizeofData = 0;
    dref.CtrlPrmsData = {};
  }

  Packet& operator=(Packet&& dref)
  {
    Destroy();

    Data = dref.Data;
    SizeofData = dref.SizeofData;
    CtrlPrmsData = dref.CtrlPrmsData;

    dref.Data = nullptr;
    dref.SizeofData = 0;
    dref.CtrlPrmsData = {};

    return *this;
  }

  Packet(const Packet& ref)
  {
    fill(ref.Data, ref.SizeofData);
    CtrlPrmsData = ref.CtrlPrmsData;
  }

  Packet& operator=(const Packet& ref)
  {
    Destroy();

    fill(ref.Data, ref.SizeofData);
    CtrlPrmsData = ref.CtrlPrmsData;
  }

  ~Packet()
  {
    Destroy();
  }

  inline void fill(const void* data, size_t size)
  {
    if (data && size)
    {
      Alloc(size);
      memcpy(Data, data, size);
    }
  }

  inline size_t size() const
  {
    return SizeofData;
  }

  inline bool empty() const
  {
    return size() == 0;
  }

  inline explicit operator bool() const
  {
    return size() > 0;
  }

  inline ControlParameters& CtrlPrms()
  {
    return CtrlPrmsData;
  }

  inline const ControlParameters& CtrlPrms() const
  {
    return CtrlPrmsData;
  }

  inline uint8_t operator[](size_t idx) const
  {
    return Data[idx];
  }

  inline const char* data() const
  {
    return Data;
  }

  void swap(Packet& ref)
  {
    std::swap(Data, ref.Data);
    std::swap(SizeofData, ref.SizeofData);
    std::swap(CtrlPrmsData, ref.CtrlPrmsData);
  }

private:
  inline void Alloc(size_t size)
  {
    Destroy();
    Data = new char[size];
    SizeofData = size;
  }

  inline void Destroy()
  {
    delete[] Data;
    Data = nullptr;
    SizeofData = 0;
  }

private:
  char* Data = nullptr;
  size_t SizeofData = 0;
  ControlParameters CtrlPrmsData = {};
};

//-------------------------------------------------------------------------------------------------
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
