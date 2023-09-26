/**
 * @file     vendors.cpp
 * @brief    Vendor-specific functions
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "vendors.h"

#include "common/locale.hpp"
#include "common/task_config.h"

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
    const Json::Value& defaultDevice = jsonConfig["default_device"];
    DefaultDevice = defaultDevice;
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
          uint8_t finded_model = 0;

          if (devices[i]["model"].isInt())
          {
            checkModel = (devices[i]["model"].asInt() == modelNumber);
            finded_model = devices[i]["model"].asInt();
          }
          else
          {
            const Json::Value& array = devices[i]["model"];
            checkModel = array.empty();
            for (int j = 0; !checkModel && j < array.size(); j++)
            {
              checkModel = (array[j].asInt() == modelNumber);
              if(checkModel) finded_model = array[j].asInt();
            }
          }

          if (!checkModel)
          {
            continue;
          }
          
          desc["model"] = finded_model;
        }

        { // Checking a device version number
          bool checkVersion = false;
          uint8_t finded_version = 0;

          if (devices[i]["version"].isInt())
          {
            checkVersion = (devices[i]["version"].asInt() == modelVersion);
            finded_version = devices[i]["version"].asInt();
          }
          else
          {
            const Json::Value& array = devices[i]["version"];
            checkVersion = array.empty();
            for (int j = 0; !checkVersion && j < array.size(); j++)
            {
              checkVersion = (array[j].asInt() == modelVersion);
              if(checkVersion) finded_version = array[j].asInt();
            }
          }

          if (!checkVersion)
          {
            continue;
          }

          desc["version"] = finded_version;
        }

        deviceDesc = devices[i]["name"].asString();
        desc["subdevices"] = devices[i]["config"]["subdevices"];
        desc["hw_uuid"] = devices[i]["hw_uuid"];
        desc["type"] = devices[i]["type"];
        
        if (devices[i]["dynamic_addr"].isNull()) {
          desc["dynamic_addr"] = 0;
        } else {
          desc["dynamic_addr"] = devices[i]["dynamic_addr"];
        }
        
        break;
      }
    }
    catch (std::exception& e)
    {
      Message(ml::error, "Vendor description problem %s\n", e.what());
    }
  }

  if (desc["subdevices"].empty())
  {
    desc["subdevices"] = DefaultDevice["subdevices"];
  }

  if (desc["hw_uuid"].empty())
    desc["hw_uuid"] = "(null)";

  Json::Value vendor;

  vendor["name"] = [&]() -> std::string {
    if (vendorDesc.size())
      return vendorDesc;

    const uint8_t* code = &osdp_PDID[0];
    std::stringstream ss;
    ss << "Undefined vendor"_locale;
    if (vendorCode != 0)
    {
      ss << " (" << std::hex << std::uppercase;
      ss << std::setw(2) << std::setfill('0') << +code[0] << ":";
      ss << std::setw(2) << std::setfill('0') << +code[1] << ":";
      ss << std::setw(2) << std::setfill('0') << +code[2] << ")";
    }
    return ss.str();
  }();

  vendor["model"] = [&]() -> std::string {
    std::stringstream ss;
    ss << (deviceDesc.size() ? deviceDesc : "Undefined device"_locale);
    return ss.str();
  }();

  vendor["hw"] = [&]() -> std::string {
    std::stringstream ss;
    ss << std::dec << std::nouppercase << +modelNumber << "." << +modelVersion;
    return ss.str();
  }();

  vendor["sn"] = [&]() -> std::string {
    // If it is on-board OSDP controller return own serial number
    if (modelNumber == 0 && vendorCode == 0x40F413)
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

  {
    auto ds = vendor["name"].asString() + ", " + vendor["model"].asString();
    if ("0.0" != vendor["hw"].asString())
    {
      ds += " (" + vendor["hw"].asString() + ")";
    }
    if ("0" != vendor["sn"].asString())
    {
      ds += ", s/n:" + vendor["sn"].asString();
    }
    if ("0.0.0" != vendor["sw"].asString())
    {
      ds += ", ver:" + vendor["sw"].asString();
    }
    vendor["string"] = ds;
  }

  vendor["oui"] = vendorCode;
  desc["vendor"] = vendor;

  { // Add link device
    auto& configSubdevices = desc["subdevices"];

    auto FindSubdevice = [&](const std::string address) -> Json::Value* {
      for (int i = 0; i < configSubdevices.size(); i++)
      {
        if (configSubdevices[i].isMember("address"))
        {
          if (configSubdevices[i]["address"].asString() == address)
          {
            return &configSubdevices[i];
          }
        }
      }
      return nullptr;
    };

    if (!FindSubdevice("/link"))
    {
      std::string address = "/link";
      Json::Value subdev;
      subdev["address"] = address;
      subdev["type"] = "link";
      subdev["name"] = "Link";
      configSubdevices.append(subdev);
    }
  }

  return desc;
}

Json::Value OsdpIdParser::CompleteDeviceDescription(const unsigned char* osdp_PDID, const unsigned char* osdp_PDCAP,
                                                    size_t pdCapSize)
{
  Json::Value devDesc = MakeDeviceDescription(osdp_PDID);

  auto& configSubdevices = devDesc["subdevices"];

  auto FindSubdevice = [&](const std::string address) -> Json::Value* {
    for (int i = 0; i < configSubdevices.size(); i++)
    {
      if (configSubdevices[i].isMember("address"))
      {
        if (configSubdevices[i]["address"].asString() == address)
        {
          return &configSubdevices[i];
        }
      }
    }
    return nullptr;
  };

  auto UpdateSubdevice = [&](const std::string& address, const Json::Value& subdev) {
    Json::Value* currSubdev = FindSubdevice(address);
    if (!currSubdev)
    {
      configSubdevices.append(subdev);
    }
    else
    {
      Json::Value& existSubdev = *currSubdev;
      if (existSubdev["type"] != subdev["type"])
      {
        existSubdev = subdev;
      }
      if (std::string::npos != existSubdev["name"].asString().find("(default)"))
      {
        existSubdev = subdev;
      }
    }
  };

  for (int i = 0; i < pdCapSize; i += 3)
  {
    const unsigned char functionCode = osdp_PDCAP[i + 0];
    const unsigned char compliance = osdp_PDCAP[i + 1];
    const unsigned char numberOf = osdp_PDCAP[i + 2];

    switch (functionCode)
    {
    case 1:
    {
      for (int n = 0; n < numberOf; n++)
      {
        std::string address = "/input/" + std::to_string(n);
        Json::Value subdev;
        subdev["address"] = address;
        subdev["type"] = "input";
        subdev["name"] = "input " + std::to_string(n + 1);
        UpdateSubdevice(address, subdev);
      }
    }
    break;
    case 2:
    {
      for (int n = 0; n < numberOf; n++)
      {
        std::string address = "/output/" + std::to_string(n);
        Json::Value subdev;
        subdev["address"] = address;
        subdev["type"] = "lock";
        subdev["name"] = "output " + std::to_string(n + 1);
        UpdateSubdevice(address, subdev);
      }
    }
    break;
    case 13:
    {
      for (int n = 0; n < numberOf; n++)
      {
        std::string address = "/reader/" + std::to_string(n);
        Json::Value subdev;
        subdev["address"] = address;
        subdev["type"] = "reader";
        subdev["name"] = "reader " + std::to_string(n + 1);
        UpdateSubdevice(address, subdev);
      }
    }
    break;
    }
  }

  return devDesc;
}

} // namespace Vendors

//-------------------------------------------------------------------------------------------------
