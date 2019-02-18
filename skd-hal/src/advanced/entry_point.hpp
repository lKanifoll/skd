/**
 * @file     entry_point.hpp
 * @brief    The entry point wrapper for shared instances
 * @details  Copyright (c) 2018-2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include <memory>

//-------------------------------------------------------------------------------------------------
/**
 * @brief Advanced functionality
 */
inline namespace Advanded
{

/**
 * @brief The entry point wrapper for shared instances
 */
template <typename _Type> class EntryPoint
{
public:
  _Type* operator->()
  {
    return &Base;
  }

  static EntryPoint& Instance()
  {
    static EntryPoint* pEntry;
    return pEntry ? *(pEntry) : *(pEntry = new EntryPoint());
  }

private:
  EntryPoint()
  {
    auto f = [](EntryPoint* ptr) { delete ptr; };
    static std::unique_ptr<EntryPoint, decltype(f)> destroyer(this, f);
  }
  EntryPoint& operator=(const EntryPoint&) = delete;
  EntryPoint& operator=(EntryPoint&&) = delete;
  EntryPoint(const EntryPoint&) = delete;
  EntryPoint(EntryPoint&&) = delete;
  ~EntryPoint() = default;

  _Type Base;
};

} // namespace Advanded

//-------------------------------------------------------------------------------------------------
