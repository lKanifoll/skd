/**
 * @file     osdp_command.hpp
 * @brief    OSDP command layer
 * @details  This layer ensures OSDP-command execution.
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

#include <cstring>

//-------------------------------------------------------------------------------------------------
#define PDEBUG // printf

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Command
{
//-------------------------------------------------------------------------------------------------
class Reader
{
public:
  Reader() = default;
  virtual ~Reader() = default;

  void ParseData(Packet&& packet)
  {
    if (ExternalParserCallback)
      ExternalParserCallback(std::move(packet));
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

  void WriteData(Packet& ref)
  {
    if (!ExternalWriterCallback)
      return;

    ExternalWriterCallback(ref);
  }

  void BindExternalWriter(const std::function<void(Packet& ref)>& callback)
  {
    ExternalWriterCallback = callback;
  }

private:
  Writer(Writer&&) = delete;
  Writer(const Writer&) = delete;
  Writer& operator=(Writer&&) = delete;
  Writer& operator=(const Writer&) = delete;

private:
  std::function<void(Packet& ref)> ExternalWriterCallback = nullptr;
};

//-------------------------------------------------------------------------------------------------
} // namespace Command
namespace L4 = Command;
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
