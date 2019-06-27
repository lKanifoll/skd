/**
 * @file     vendors.h
 * @brief    Vendor-specific functions
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include <jsoncpp/json/json.h>

#include <map>

#include <cstdint>

//-------------------------------------------------------------------------------------------------
/** @brief Vendor-specific functions
 */
namespace Vendors
{

class OsdpIdParser
{
public:
  OsdpIdParser(const std::string& configFilename = "");
  ~OsdpIdParser() = default;

  int Init(const std::string& configFilename);

  /**
   * @return Json::Value
   * {
   *   "vendor" : "<description>",
   *   "subdevices" : [
   *     {
   *       "address": "<subdevice_address>",
   *       "type": "<subdevice_type>"
   *     }
   *   ]
   * }
   */
  Json::Value MakeDeviceDescription(const unsigned char* osdp_PDID);

protected:
  std::string MakeDeviceVendorString(const unsigned char* osdp_PDID, const std::string& vendorDesc,
                                     const std::string& deviceDesc);

private:
  using VendorCode_t = size_t;
  std::map<VendorCode_t, Json::Value> VendorsMap;
};

} // namespace Vendors

//-------------------------------------------------------------------------------------------------
