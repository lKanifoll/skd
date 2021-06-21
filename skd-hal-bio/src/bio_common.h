/**
 * @file     bio_common.h
 * @brief    Common types and functions
 * @details  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include <iconv.h>

#include <functional>
#include <string>
#include <type_traits>

#include <cstdint>

//-------------------------------------------------------------------------------------------------
namespace Bio
{
//-------------------------------------------------------------------------------------------------
uint64_t GetTickCountMs();
uint64_t GetTickCountUs();
uint64_t GetTimestampMs();
std::string GetUuid();

void PrintBufferedData(const char* data, size_t size, const char* prefix = "");

std::string decode64(const std::string& val);
std::string encode64(const std::string& val);

//-------------------------------------------------------------------------------------------------
class IConv
{
public:
  IConv(const char* tocode, const char* fromcode)
  {
    ic = iconv_open(tocode, fromcode);
  }
  ~IConv()
  {
    iconv_close(ic);
  }

  std::string Convert(std::string in)
  {
    std::string out = in;
    char* inbuf = const_cast<char*>(in.data());
    size_t inbytesleft = in.size();
    char* outbuf = const_cast<char*>(out.data());
    size_t outbytesleft = out.size();

    size_t res = iconv(ic, &inbuf, &inbytesleft, &outbuf, &outbytesleft);
    if (res)
      return in;

    out.resize(out.size() - outbytesleft);
    printf("in = %s, out = %s, (%zu %zu) (%zu)", in.data(), out.data(), inbytesleft, outbytesleft, out.size());
    return out;
  }

private:
  iconv_t ic;
};

//-------------------------------------------------------------------------------------------------
/** @brief Watching POLL requests and allow replace their by other requests
 */
class PollWatcher
{
public:
  bool Check(int addr, int period)
  {
    if (addr < MaxAddrValue && ++DevState[addr].PollCtr > period)
    {
      DevState[addr].PollCtr = 0;
      return true;
    }
    return false;
  }

  void Reset(int addr)
  {
    DevState[addr].PollCtr = 0;
  }

private:
  static const size_t MaxAddrValue = 0x7F;
  struct
  {
    size_t PollCtr;
  } DevState[MaxAddrValue] = {};
};

//-------------------------------------------------------------------------------------------------
} // namespace Bio

//-------------------------------------------------------------------------------------------------
#define __disallow_copy_and_move(TypeName)                                                                             \
  TypeName(TypeName&&) = delete;                                                                                       \
  TypeName(const TypeName&) = delete;                                                                                  \
  TypeName& operator=(TypeName&&) = delete;                                                                            \
  TypeName& operator=(const TypeName&) = delete;

//-------------------------------------------------------------------------------------------------
