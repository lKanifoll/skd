/**
 * @file     vendors.cpp
 * @brief    Vendor-specific functions
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "vendors.h"

#include "runtime/task_config.h"

#include <fstream>
#include <iomanip>
#include <sstream>
#include <string>

//-------------------------------------------------------------------------------------------------
namespace Vendors
{

OsdpIdParser::OsdpIdParser(const std::string& configFilename)
{
  Init(configFilename);
}

int OsdpIdParser::Init(const std::string& configFilename)
{
  try
  {
    std::ifstream ConfigFile(configFilename);
    Json::Reader jsonReader;
    Json::Value jsonConfig;
    jsonReader.parse(ConfigFile, jsonConfig);

    const Json::Value& vendors = jsonConfig["vendors"];
    for (int i = 0; i < vendors.size(); i++)
    {
      auto OuiToIntCode = [](const std::string& str) -> size_t {
        size_t res = -1;
        int bytes[3] = {-1, -1, -1};

        sscanf(str.c_str(), "%02x:%02x:%02x", &bytes[0], &bytes[1], &bytes[2]);
        if ((bytes[0] >= 0 && bytes[0] < 0xFF) && (bytes[1] >= 0 && bytes[1] < 0xFF) &&
            (bytes[2] >= 0 && bytes[2] < 0xFF))
        {
          uint8_t byte0 = bytes[0];
          uint8_t byte1 = bytes[1];
          uint8_t byte2 = bytes[2];
          res = byte0 << 16 | byte1 << 8 | byte2;
        }

        return res;
      };

      size_t vendorCode = OuiToIntCode(vendors[i]["oui"].asString());
      if (-1 != vendorCode)
        VendorsMap[vendorCode] = vendors[i];
    }
  }
  catch (std::exception& e)
  {
    Message(ml::error, "Vendors configurations problem: %s\n", e.what());
  }

  return 0;
}

Json::Value OsdpIdParser::MakeDeviceDescription(const unsigned char* osdp_PDID)
{
  Json::Value desc;

  const uint32_t vendorCode = osdp_PDID[2] | (osdp_PDID[1] << 8) | (osdp_PDID[0] << 16);
  const uint8_t modelNumber = osdp_PDID[3];
  const uint8_t modelVersion = osdp_PDID[4];

  auto res = VendorsMap.find(vendorCode);

  std::string vendorDesc = "";
  std::string deviceDesc = "";

  desc["subdevices"] = Json::Value(Json::arrayValue);

  if (VendorsMap.end() != res)
  {
    try
    {
      vendorDesc = (*res).second["name"].asString();
      const Json::Value& devices = (*res).second["devices"];
      for (int i = 0; i < devices.size(); i++)
      {
        { // Checking a device model number
          bool checkModel = false;

          if (devices[i]["model"].isInt())
          {
            checkModel = (devices[i]["model"].asInt() == modelNumber);
          }
          else
          {
            const Json::Value& array = devices[i]["model"];
            for (int j = 0; !checkModel && j < array.size(); j++)
            {
              checkModel = (array[j].asInt() == modelNumber);
            }
          }

          if (!checkModel)
          {
            continue;
          }
        }

        { // Checking a device version number
          bool checkVersion = false;

          if (devices[i]["version"].isInt())
          {
            checkVersion = (devices[i]["version"].asInt() == modelVersion);
          }
          else
          {
            const Json::Value& array = devices[i]["version"];
            for (int j = 0; !checkVersion && j < array.size(); j++)
            {
              checkVersion = (array[j].asInt() == modelVersion);
            }
          }

          if (!checkVersion)
          {
            continue;
          }
        }

        deviceDesc = devices[i]["name"].asString();
        desc["subdevices"] = devices[i]["config"]["subdevices"];
        desc["hw_uuid"] = devices[i]["hw_uuid"];
        break;
      }
    }
    catch (std::exception& e)
    {
      Message(ml::error, "Vendor description problem %s\n", e.what());
    }
  }

  Json::Value vendor;

  vendor["name"] = [&]() -> std::string {
    if (vendorDesc.size())
      return vendorDesc;

    const uint8_t* vendorCode = &osdp_PDID[0];
    std::stringstream ss;
    ss << "Undefined vendor";
    ss << " (" << std::hex << std::uppercase;
    ss << std::setw(2) << std::setfill('0') << +vendorCode[0] << ":";
    ss << std::setw(2) << std::setfill('0') << +vendorCode[1] << ":";
    ss << std::setw(2) << std::setfill('0') << +vendorCode[2] << ")";
    return ss.str();
  }();

  vendor["model"] = [&]() -> std::string {
    std::stringstream ss;
    ss << (deviceDesc.size() ? deviceDesc : "Undefined device");
    return ss.str();
  }();

  vendor["hw"] = [&]() -> std::string {
    std::stringstream ss;
    ss << std::dec << std::nouppercase << +modelNumber << "." << +modelVersion;
    return ss.str();
  }();

  vendor["sn"] = [&]() -> std::string {
    // If it is on-board OSDP controller return own serial number
    if (modelNumber == 0)
    {
      return RootEntry::Instance()->Settings().MachineId;
    }

    const uint32_t SerialNumber = osdp_PDID[5] | (osdp_PDID[6] << 8) | (osdp_PDID[7] << 16) | (osdp_PDID[8] << 24);
    return std::to_string(SerialNumber);
  }();

  vendor["sw"] = [&]() -> std::string {
    const uint8_t fwMajor = osdp_PDID[9];
    const uint8_t fwMinor = osdp_PDID[10];
    const uint8_t fwBuild = osdp_PDID[11];
    return std::to_string(fwMajor) + "." + std::to_string(fwMinor) + "." + std::to_string(fwBuild);
  }();

  vendor["string"] = vendor["name"].asString() + ", " + vendor["model"].asString() + " (" + vendor["hw"].asString() +
                     "), " + "s/n:" + vendor["sn"].asString() + ", ver:" + vendor["sw"].asString();

  vendor["oui"] = vendorCode;
  desc["vendor"] = vendor;

  return desc;
}

} // namespace Vendors

//-------------------------------------------------------------------------------------------------
