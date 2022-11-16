/**
 * @file     wiegand.cpp
 * @brief    Wiegand-specific functions
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "wiegand.h"

#include <boost/multiprecision/cpp_int.hpp>

#include <sstream>

//-------------------------------------------------------------------------------------------------
namespace Wiegand
{
namespace _26bit
{
namespace H10301
{
uint32_t GetFullCode(const uint8_t* data)
{
  uint32_t res = (data[0] << 24) | (data[1] << 16) | (data[2] << 8) | data[3];
  res >>= 7;
  res &= 0x00FFFFFF;
  return res;
}

uint8_t GetFacilityCode(const uint8_t* data)
{
  uint16_t res = (data[0] << 8) | data[1];
  res >>= 7;
  res &= 0x00FF;
  return res;
}

uint16_t GetCardholderId(const uint8_t* data)
{
  uint32_t res = (data[1] << 16) | (data[2] << 8) | data[3];
  res >>= 7;
  res &= 0x0000FFFF;
  return res;
}
} // namespace H10301
} // namespace _26bit

//-------------------------------------------------------------------------------------------------
namespace _33bit
{
namespace D10202
{
uint32_t GetFullCode(const uint8_t* data)
{
  uint32_t res = (data[0] << 24) | (data[1] << 16) | (data[2] << 8) | data[3];
  res &= 0x7FFFFFFF;
  return res;
}

uint8_t GetFacilityCode(const uint8_t* data)
{
  uint8_t res = data[0];
  res &= 0x7F;
  return res;
}

uint32_t GetCardholderId(const uint8_t* data)
{
  uint32_t res = (data[1] << 16) | (data[2] << 8) | data[3];
  res &= 0x00FFFFFF;
  return res;
}
} // namespace D10202
} // namespace _33bit

//-------------------------------------------------------------------------------------------------
namespace _34bit
{
namespace N1002
{
uint32_t GetFullCode(const uint8_t* data)
{
  uint64_t res = (static_cast<uint64_t>(data[0]) << 32) | (static_cast<uint64_t>(data[1]) << 24) | (data[2] << 16) | (data[3] << 8) | data[4];
  res >>= 7;
  res &= 0x00000000FFFFFFFF;
  return res;
}

uint16_t GetFacilityCode(const uint8_t* data)
{
  uint32_t res = (data[0] << 16) | (data[1] << 8) | data[2];
  res >>= 7;
  res &= 0x0000FFFF;
  return res;
}

uint16_t GetCardholderId(const uint8_t* data)
{
  uint32_t res = (data[2] << 16) | (data[3] << 8) | data[4];
  res >>= 7;
  res &= 0x0000FFFF;
  return res;
}
} // namespace N1002
} // namespace _34bit

//-------------------------------------------------------------------------------------------------
namespace _35bit
{
namespace H51644
{
uint64_t GetFullCode(const uint8_t* data)
{
  uint64_t res = (static_cast<uint64_t>(data[0]) << 32) | (static_cast<uint64_t>(data[1]) << 24) | (data[2] << 16) | (data[3] << 8) | data[4];
  res >>= 6;
  res &= 0x00000001FFFFFFFF;
  return res;
}

uint16_t GetFacilityCode(const uint8_t* data)
{
  uint16_t res = (data[0] << 8) | data[1];
  res >>= 2;
  res &= 0x1FFF;
  return res;
}

uint32_t GetCardholderId(const uint8_t* data)
{
  uint32_t res = (data[1] << 24) | (data[2] << 16) | (data[3] << 8) | data[4];
  res >>= 6;
  res &= 0x000FFFFF;
  return res;
}
} // namespace H51644
} // namespace _35bit

//-------------------------------------------------------------------------------------------------

namespace _36bit
{
namespace C10202
{
uint64_t GetFullCode(const uint8_t* data)
{
  uint64_t res = (static_cast<uint64_t>(data[0]) << 32) | (static_cast<uint64_t>(data[1]) << 24) | (data[2] << 16) | (data[3] << 8) | data[4];
  res >>= 5;
  res &= 0x00000003FFFFFFFF;
  return res;
}

uint16_t GetFacilityCode(const uint8_t* data)
{
  uint16_t res = (data[2] << 8) | data[3];
  res >>= 1;
  res &= 0xFF;
  return res;
}

uint32_t GetCardholderId(const uint8_t* data)
{
  uint32_t res = (data[2] << 16) | (data[3] << 8) | data[4];
  res >>= 7;
  res &= 0xFFFF;
  return res;
}
} // namespace C10202
} // namespace _36bit

//-------------------------------------------------------------------------------------------------
namespace _37bit
{
namespace H10302
{
uint64_t GetFullCode(const uint8_t* data)
{
  uint64_t res = (static_cast<uint64_t>(data[0]) << 32) | (static_cast<uint64_t>(data[1]) << 24) | (data[2] << 16) | (data[3] << 8) | data[4];
  res >>= 4;
  res &= 0x00000007FFFFFFFF;
  return res;
}
uint64_t GetCardholderId(const uint8_t* data)
{
  return GetFullCode(data);
}
} // namespace H10302
} // namespace _37bit

//-------------------------------------------------------------------------------------------------
namespace _37bit
{
namespace H10304
{
uint64_t GetFullCode(const uint8_t* data)
{
  uint64_t res = (static_cast<uint64_t>(data[0]) << 32) | (static_cast<uint64_t>(data[1]) << 24) | (data[2] << 16) | (data[3] << 8) | data[4];
  res >>= 4;
  res &= 0x00000007FFFFFFFF;
  return res;
}
uint16_t GetFacilityCode(const uint8_t* data)
{
  uint32_t res = (data[0] << 16) | (data[1] << 8) | data[2];
  res >>= 7;
  res &= 0x0000FFFF;
  return res;
}
uint32_t GetCardholderId(const uint8_t* data)
{
  uint32_t res = (data[2] << 16) | (data[3] << 8) | data[4];
  res >>= 4;
  res &= 0x0007FFFF;
  return res;
}
} // namespace H10304
} // namespace _37bit

//-------------------------------------------------------------------------------------------------
namespace _44bit
{
namespace PK2
{
uint64_t GetFullCode(const uint8_t* data)
{
  uint64_t res = (static_cast<uint64_t>(data[0]) << 40) | (static_cast<uint64_t>(data[1]) << 32) | (static_cast<uint64_t>(data[2]) << 24) | (data[3] << 16) | (data[4] << 8) | data[5];
  res >>= 1;
  res &= 0x000003FFFFFFFFFF;
  return res;
}
} // namespace PK2
} // namespace _44bit

//-------------------------------------------------------------------------------------------------
namespace _48bit
{
namespace corp1000
{
uint64_t GetFullCode(const uint8_t* data)
{
  uint64_t res = (static_cast<uint64_t>(data[0]) << 40) | (static_cast<uint64_t>(data[1]) << 32) | (static_cast<uint64_t>(data[2]) << 24) | (data[3] << 16) | (data[4] << 8) | data[5];
  res >>= 2;
  res &= 0x00001FFFFFFFFFFF;
  return res;
}
} // namespace corp1000 (0, 1, 47 parity bits (HID))
} // namespace _48bit

//-------------------------------------------------------------------------------------------------
namespace _56bit
{
namespace PK2
{
uint64_t GetFullCode(const uint8_t* data)
{
  uint64_t res;
  uint8_t* res_b = reinterpret_cast<uint8_t*>(&res);
  res_b[0] = data[6];
  res_b[1] = data[5];
  res_b[2] = data[4];
  res_b[3] = data[3];
  res_b[4] = data[2];
  res_b[5] = data[1];
  res_b[6] = data[0];
  res_b[7] = 0;
  return res;
}
} // namespace PK2
} // namespace _56bit

//-------------------------------------------------------------------------------------------------
namespace _x8bit
{
uint64_t GetFullCode(const uint8_t* data, int count)
{
  uint64_t res = 0;
  uint8_t* res_b = reinterpret_cast<uint8_t*>(&res);

  int len = (count % 64) / 8;
  for (int i = 0; i < len; i++)
  {
    res_b[i] = data[len - 1 - i];
  }

  return res;
}
} // namespace _x8bit

//-------------------------------------------------------------------------------------------------
namespace _raw
{
uint64_t GetFullCode(const uint8_t* data, int count)
{
  uint64_t res = 0;
  uint8_t* res_b = reinterpret_cast<uint8_t*>(&res);

  int len = ((count % 64) + 7) / 8;
  for (int i = 0; i < len; i++)
  {
    res_b[i] = data[len - 1 - i];
  }

  return res;
}
} // namespace _raw

//-------------------------------------------------------------------------------------------------
namespace _to_string
{
std::string GetFullCode(const uint8_t* data, int count, const std::string& format)
{
  boost::multiprecision::cpp_int intRes = 0;
  for (int i = 0, b = 0; i < count;)
  {
    for (int ii = 0; ii < 8 && i < count; ii++, i++)
    {
      intRes <<= 1;
      bool value = (data[b] >> (8 - ii) - 1) & 1;
      if (value)
        intRes |= 1;
    }

    b++;
  }

  if (format == "dec")
  {
    std::stringstream ss;
    ss << intRes;
    return ss.str();
  }
  if (format == "hex")
  {
    std::stringstream ss;
    ss << std::hex << intRes;
    return ss.str();
  }
  if (format == "bin")
  {
    std::string s(count, '0');
    for (int i = 0; i < count; i++)
    {
      if (boost::multiprecision::bit_test(intRes, i))
        s[(count - 1) - i] = '1';
    }
    return s;
  }
  return "(invalid code)";
}

std::string GetFullCodeWithoutBoundaryBits(const uint8_t* data, int count, const std::string& format)
{
  boost::multiprecision::cpp_int intRes = 0;
  for (int i = 0, b = 0; i < count;)
  {
    for (int ii = 0; ii < 8 && i < count; ii++, i++)
    {
      if (i == 0) // Skip the first bit
        continue;
      if (i == count - 1) // Skip the last bit
        continue;

      intRes <<= 1;
      bool value = (data[b] >> (8 - ii) - 1) & 1;
      if (value)
        intRes |= 1;
    }

    b++;
  }

  if (format == "dec")
  {
    std::stringstream ss;
    ss << intRes;
    return ss.str();
  }
  if (format == "hex")
  {
    std::stringstream ss;
    ss << std::hex << intRes;
    return ss.str();
  }
  if (format == "bin")
  {
    std::string s(count, '0');
    for (int i = 0; i < count; i++)
    {
      if (boost::multiprecision::bit_test(intRes, i))
        s[(count - 1) - i] = '1';
    }
    return s;
  }
  return "(invalid code)";
}
} // namespace _to_string

//-------------------------------------------------------------------------------------------------
} // namespace Wiegand

//-------------------------------------------------------------------------------------------------

