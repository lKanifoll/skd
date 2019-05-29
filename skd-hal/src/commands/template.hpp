/**
 * @file     template.hpp
 * @brief    .
 * @details  .
 *  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "osdp_common.h"
#include "runtime/task_config.h"

//-------------------------------------------------------------------------------------------------
#define PDEBUG printf

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Commands
{
namespace Template
{
//-------------------------------------------------------------------------------------------------
class Manager
{
public:
  Manager() = default;
  ~Manager() = default;

  bool Init()
  {
    return true;
  }

  void Reset()
  {
  }

  Packet GetCommand()
  {
    return Packet();
  }

  void PutAnswer(const Packet& packet)
  {
  }
};

//-------------------------------------------------------------------------------------------------
} // namespace Template
} // namespace Commands
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
