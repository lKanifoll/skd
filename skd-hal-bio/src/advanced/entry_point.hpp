/**
 * @file     entry_point.hpp
 * @brief    The entry point wrapper for shared instances
 * @details  Copyright (c) 2018-2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include <memory>
#include <mutex>

//-------------------------------------------------------------------------------------------------
/**
 * @brief Advanced functionality
 */
inline namespace Advanced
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
    static std::mutex m;
    if (pEntry)
    {
      return *(pEntry);
    }
    else
    {
      std::lock_guard<std::mutex> lk(m);
      return pEntry ? *(pEntry) : *(pEntry = new EntryPoint());
    }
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

} // namespace Advanced

//-------------------------------------------------------------------------------------------------
