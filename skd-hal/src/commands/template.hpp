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
  virtual ~Manager() = default;

  bool Init()
  {
    return true;
  }

  virtual void Reset()
  {
  }

  virtual Packet GetCommand()
  {
    return Packet();
  }

  virtual void PutAnswer(const Packet& packet)
  {
  }

  virtual bool IsActive()
  {
    return false;
  }
};

//-------------------------------------------------------------------------------------------------
} // namespace Template
} // namespace Commands
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
