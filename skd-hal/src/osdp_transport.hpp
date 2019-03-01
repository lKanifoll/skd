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

#include <functional>

//-------------------------------------------------------------------------------------------------
#define PDEBUG // printf

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Transport
{
//-------------------------------------------------------------------------------------------------
class Reader
{
public:
  Reader() = default;
  virtual ~Reader() = default;

  void ParseData(Packet&& dref)
  {
    if (ExternalParserCallback)
      ExternalParserCallback(std::move(dref));
  }

  void BindExternalParser(const std::function<void(Packet&& dref)>& callback)
  {
    ExternalParserCallback = callback;
  }

private:
  Reader(Reader&&) = delete;
  Reader(const Reader&) = delete;
  Reader& operator=(Reader&&) = delete;
  Reader& operator=(const Reader&) = delete;

private:
  std::function<void(Packet&& dref)> ExternalParserCallback = nullptr;
};

//-------------------------------------------------------------------------------------------------
class Writer
{
public:
  Writer() = default;
  virtual ~Writer() = default;

  void WriteData(const Packet& ref)
  {
    if (ExternalWriterCallback)
      ExternalWriterCallback(ref);
  }

  void BindExternalWriter(const std::function<void(const Packet& ref)>& callback)
  {
    ExternalWriterCallback = callback;
  }

private:
  Writer(Writer&&) = delete;
  Writer(const Writer&) = delete;
  Writer& operator=(Writer&&) = delete;
  Writer& operator=(const Writer&) = delete;

private:
  std::function<void(const Packet& ref)> ExternalWriterCallback = nullptr;
};

//-------------------------------------------------------------------------------------------------
} // namespace Transport
namespace L3 = Transport;
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
