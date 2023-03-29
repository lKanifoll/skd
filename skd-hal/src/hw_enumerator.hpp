/**
 * @file     hw_enumerator.hpp
 * @brief    ...
 * @details  ...
 *  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "mqtt_client.hpp"
#include "osdp_common.h"
#include "redis_client.hpp"
#include "common/task_config.h"

#include <jsoncpp/json/json.h>

#include <list>
#include <map>
#include <mutex>
#include <set>
#include <string>

#include <cstring>

//-------------------------------------------------------------------------------------------------
class DeviceEnumerator
{
public:
  struct Device
  {
    int Addr = -1;
    int Delay = 0;
    uint64_t Timepoint = 0;

    struct
    {
      std::string Address;
      std::string Uuid;
      std::string HwUuid;
      std::string VendorName;
      std::string ModelName;
      size_t OuiCode;
      std::set<std::string> Subdevices;
    } Info;
  };

  using DevAddrType = size_t;

public:
  DeviceEnumerator(bool initFromRedis = true, bool autoRefresh = true, bool excpAllow = false)
    : MqttRunLocalAsyncLoop{autoRefresh}
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback =
        std::bind(&DeviceEnumerator::MqttOnMessageCallback, this, std::placeholders::_1, std::placeholders::_2);
    Mqtt.OnConnectCallback = std::bind(&DeviceEnumerator::MqttOnConnectCallback, this);

    if (initFromRedis)
      Init(excpAllow);
  };
  virtual ~DeviceEnumerator()
  {
    Mqtt.unsubscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback = 0;
    Mqtt.OnConnectCallback = 0;
  };

  void Init(const Json::Value& jsonDevList)
  {
    std::list<Device> localDeviceList;
    if (RootEntry::Instance()->Settings().PollZeroDevice)
    {
      Device newDevice;
      newDevice.Addr = Osdp::InternalProxyAddress;
      localDeviceList.push_back(newDevice);
    }

    InitListFlag = true;

    if (!jsonDevList.empty())
    {
      for (int idx = 0; !jsonDevList[idx].empty(); idx++)
      {
        try
        {
          Device newDevice;

          if (!jsonDevList[idx]["addr"].empty() && jsonDevList[idx]["addr"].isInt())
            newDevice.Addr = jsonDevList[idx]["addr"].asInt();

          if (!jsonDevList[idx]["delay"].empty() && jsonDevList[idx]["delay"].isInt())
            newDevice.Delay = jsonDevList[idx]["delay"].asInt();

          if (newDevice.Addr >= 0 && newDevice.Addr <= 0x7F)
            localDeviceList.push_back(newDevice);
        }
        catch (std::exception& e)
        {
          Message(ml::error, "Parse data error: %s\n", e.what());
        }
      }
    }

    std::lock_guard<std::mutex> lk(DeviceListMutex);
    std::swap(localDeviceList, DeviceList);
  }

  void Init(bool excpAllow = false)
  {
    InitSettings.TryMode = !TryInit(true, excpAllow);
    if (!InitSettings.TryMode)
    {
      InitListFlag = true;
    }
  }

  bool TryInit(bool firstTry = false, bool excpAllow = false)
  {
    if (!firstTry)
    {
      if (Osdp::GetTickCountMs() - InitSettings.LastTryTime < InitSettings.TryIntervalMs)
      {
        return false;
      }
    }

    InitSettings.LastTryTime = Osdp::GetTickCountMs();

    std::map<DevAddrType, Device> localDeviceMap;
    bool error = false;
    bool enableHalfDuplexArbitration = false;

    try
    {
      Redis::Client rcli;
      rcli.SELECT(1);

      struct
      {
        std::string ControllerId;
        std::string LineId;
        bool Enable;
      } backup = {};

      // Check if this device should to reserve the other one
      rcli.LRANGE("osdp_lines_backup_controllers", 0, -1, [&](const std::string& ctrlId) {
        if (ctrlId != RootEntry::Instance()->Settings().MachineId)
          return false;

        std::string lineId = "line_" + std::to_string(RootEntry::Instance()->Settings().ChannelId);
        rcli.HGETALL("osdp_lines_backup:" + ctrlId + ":" + lineId, [&](const std::string& key, const std::string& val) {
          if (key == "controller")
            backup.ControllerId = val;
          else if (key == "line")
            backup.LineId = val;
          return false;
        });
      });

      rcli.LRANGE("devices_all", 0, -1, [&](const std::string& devId) {
        Device newDevice;
        std::string controllerID;

        rcli.HGETALL("device:" + devId, [&](const std::string& key, const std::string& val) {
          if (key == "controller")
            controllerID = val;
          else if (key == "uuid")
            newDevice.Info.Uuid = val;
          else if (key == "address")
            newDevice.Info.Address = val;
          else if (key == "hw_uuid")
            newDevice.Info.HwUuid = val;
          else if (key == "vendor_name")
            newDevice.Info.VendorName = val;
          else if (key == "model_name")
            newDevice.Info.ModelName = val;
          else if (key == "oui_code")
            newDevice.Info.OuiCode = std::stoi(val);
          return false;
        });

        if (newDevice.Info.Uuid.empty())
          return false;

        if (controllerID != RootEntry::Instance()->Settings().MachineId)
        {
          if (controllerID != backup.ControllerId)
          {
            return false;
          }
        }
        int res = Osdp::GetDeviceAddressByString(newDevice.Info.Address);
        if (res < 0)
        {
          res = Osdp::GetDeviceAddressByString(newDevice.Info.Address, backup.LineId);
          if (res < 0)
          {
            return false;
          }
        }

        Message(ml::trace, "Device id = %s\n", newDevice.Info.Address.c_str());
        newDevice.Addr = res;
        newDevice.Delay = 0;

        rcli.LRANGE("device_subdevs_all:" + newDevice.Info.Uuid, 0, -1, [&](const std::string& id) {
          Message(ml::trace, "Subdevice id = %s\n", id.c_str());
          newDevice.Info.Subdevices.insert(id);
          return false;
        });

        if (newDevice.Addr >= 0 && newDevice.Addr <= 0x7F)
        {
          localDeviceMap[newDevice.Addr] = newDevice;
          backup.Enable = (controllerID == backup.ControllerId);
        }

        if (backup.Enable)
        {
          enableHalfDuplexArbitration = true;
          Message(ml::info, "Enable backup mode (controller = %s, line = %s)\n", backup.ControllerId.c_str(),
                  backup.LineId.c_str());
        }

        return false;
      });
    }
    catch (std::exception& e)
    {
      if (excpAllow)
        throw;
      Message(ml::warning, "Redis configuration error: %s\n", e.what());
      error = true;

      std::lock_guard<std::mutex> lk(DeviceListMutex);
      localDeviceMap = DeviceMap; // Retain a previous configuration
    }

    if (RootEntry::Instance()->Settings().PollZeroDevice)
    {
      if (localDeviceMap.end() == localDeviceMap.find(Osdp::InternalProxyAddress))
      {
        Device newDevice;
        newDevice.Addr = Osdp::InternalProxyAddress;
        localDeviceMap[newDevice.Addr] = newDevice;
      }
    }
    else
    {
      localDeviceMap.erase(Osdp::InternalProxyAddress);
    }

    std::list<Device> localDeviceList;
    for (auto& x : localDeviceMap)
      localDeviceList.push_back(x.second);

    {
      std::lock_guard<std::mutex> lk(DeviceListMutex);
      std::swap(localDeviceList, DeviceList);
      std::swap(localDeviceMap, DeviceMap);
    }

    // Make delays for Zero-address device, if no other devices present
    if (DeviceList.size() == 1 && DeviceList.front().Addr == Osdp::InternalProxyAddress &&
        DeviceList.front().Delay == 0)
      DeviceList.front().Delay = RootEntry::Instance()->Settings().ZeroDevicePollInterval;

    if (!error)
    {
      RootEntry::Instance()->UserData.HalfDuplexArbitration = enableHalfDuplexArbitration ? 1 : 0;
    }

    return !error;
  }

  void ReTryInit()
  {
    if (InitSettings.TryMode)
    {
      InitSettings.TryMode = !TryInit();
      if (!InitSettings.TryMode)
      {
        Message(ml::warning, "Hw configuration reloaded successfully\n");
      }
    }
  }

  bool Empty()
  {
    ReTryInit();
    return DeviceList.empty();
  }

  int Size()
  {
    ReTryInit();
    return DeviceList.size();
  }

  const Device& GetCurrDevice()
  {
    ReTryInit();
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    return DeviceList.front();
  };

  const Device& GetNextDevice()
  {
    ReTryInit();
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    DeviceList.push_back(DeviceList.front());
    DeviceList.pop_front();
    return DeviceList.front();
  };

  const Device& GetDeviceConf(DevAddrType addr)
  {
    ReTryInit();
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    auto res = DeviceMap.find(addr);
    if (DeviceMap.end() == res)
      throw std::logic_error("No device in device map");
    return res->second;
  };

  template <typename __cb> void ForEach(__cb cb)
  {
    ReTryInit();
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    for (const auto& x : DeviceList)
    {
      cb(x);
    }
  }

protected:
  void MqttOnMessageCallback(const std::string& topic, const Json::Value& message)
  {
    Message(ml::trace, ">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
    if (topic == CommandsTopic)
    {
      try
      {
        std::string type = message["type"].asString();
        if ((type == "RELOAD HAL DEVICE LIST") || (type == "RELOAD REDUNDANCY CONFIG"))
        {
          this->Init();
        }
      }
      catch (std::exception& e)
      {
        Message(ml::error, "Error: %s\n", e.what());
      }
    }
  }

  void MqttOnConnectCallback()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
  }

protected:
  bool InitListFlag = false;
  std::list<Device> DeviceList;
  std::map<DevAddrType, Device> DeviceMap;
  mutable std::mutex DeviceListMutex;

private:
  __disallow_copy_and_move(DeviceEnumerator);

private:
  const bool MqttRunLocalAsyncLoop;
  Mqtt::Client Mqtt{"DevEnum:" + Osdp::GetUuid(), MqttRunLocalAsyncLoop};
  std::string CommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/set";

  struct
  {
    const int TryIntervalMs = 10000;
    uint64_t LastTryTime = 0;
    bool TryMode = false;
  } InitSettings;
};

//-------------------------------------------------------------------------------------------------
class DevicePollEnumerator : public DeviceEnumerator
{
public:
  DevicePollEnumerator() = default;
  ~DevicePollEnumerator() = default;

  const Device& GetNextPollDevice()
  {
    if (InitListFlag)
      InitListFlag = false;
    else
      GetNextDevice();

    if (Empty())
      throw std::logic_error("Device poll list is empty");

    auto& device = DeviceList.front();
    if (DeviceList.size() > 1 && device.Addr == Osdp::InternalProxyAddress && device.Delay == 0)
    {
      auto interval = RootEntry::Instance()->Settings().ZeroDevicePollInterval;
      auto timepoint = Osdp::GetTickCountMs();
      if (timepoint - device.Timepoint > interval)
      {
        device.Timepoint = timepoint;
      }
      else
      {
        GetNextDevice();
      }
    }

    return GetCurrDevice();
  };

private:
  __disallow_copy_and_move(DevicePollEnumerator);
};

//-------------------------------------------------------------------------------------------------
class DeviceSearchEnumerator
{
public:
  struct Device
  {
    int Addr = -1;
    int Delay = 0;
    size_t Baudrate = 0;
  };

public:
  DeviceSearchEnumerator()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback =
        std::bind(&DeviceSearchEnumerator::MqttOnMessageCallback, this, std::placeholders::_1, std::placeholders::_2);
    Mqtt.OnConnectCallback = std::bind(&DeviceSearchEnumerator::MqttOnConnectCallback, this);
  };
  virtual ~DeviceSearchEnumerator()
  {
    Mqtt.unsubscribe(nullptr, CommandsTopic.c_str());
    Mqtt.OnMessageCallback = 0;
    Mqtt.OnConnectCallback = 0;
  };

  void Init(size_t startAddr = 0x00, size_t stopAddr = 0x7E, std::list<std::size_t> baudrates = {0},
            bool touchZeroDevice = true)
  {
    std::list<Device> localDeviceList;

    InitListFlag = true;

    if (stopAddr > 0x7F)
      stopAddr = 0x7F;

    if (touchZeroDevice)
    {
      Device newDevice;
      newDevice.Addr = Osdp::InternalProxyAddress;
      newDevice.Delay = 0;
      localDeviceList.push_back(newDevice);
    }

    if (baudrates.empty())
      baudrates.push_back(0);

    for (auto x : baudrates)
    {
      if (startAddr <= stopAddr)
      {
        for (size_t i = startAddr; i <= stopAddr; i++)
        {
          if (i == Osdp::InternalProxyAddress && false == touchZeroDevice)
            continue;

          Device newDevice;
          newDevice.Addr = i;
          newDevice.Delay = 0;
          newDevice.Baudrate = x;
          localDeviceList.push_back(newDevice);
        }
      }
    }

    std::lock_guard<std::mutex> lk(DeviceListMutex);
    std::swap(localDeviceList, DeviceList);
    DeviceListCapacity = DeviceList.size();
  }

  void Release()
  {
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    DeviceList.clear();
  }

  inline bool Empty() const
  {
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    return DeviceList.empty();
  }

  inline int FillingRate() const
  {
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    return (100 * DeviceList.size()) / DeviceListCapacity;
  }

  const Device& GetCurrDevice() const
  {
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    return DeviceList.front();
  };

  const Device& GetNextDevice()
  {
    std::lock_guard<std::mutex> lk(DeviceListMutex);
    DeviceList.pop_front();
    return DeviceList.front();
  };

  Osdp::Packet GetNextIdPacket()
  {
    if (InitListFlag)
      InitListFlag = false;
    else
      GetNextDevice();

    if (Empty())
      return Osdp::Packet();

    const Device& device = GetCurrDevice();

    Osdp::Packet packet;
    packet.Header().ADDR = device.Addr;
    packet.Header().CTRL.CRC = 1;
    packet += {static_cast<unsigned char>(Osdp::CmdType::ID)};
    packet += {0};
    return packet;
  };

protected:
  void MqttOnMessageCallback(const std::string& topic, const Json::Value& message)
  {
    Message(ml::trace, ">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
    if (topic == CommandsTopic)
    {
      try
      {
        std::string ifName = "if" + std::to_string(RootEntry::Instance()->Settings().ChannelId);
        std::string type = message["type"].asString();

        auto SendStatus = [&]() {
          Json::Value newEvent;
          newEvent["type"] = "STATUS";

          if (Empty())
          {
            newEvent[ifName.c_str()]["status"] = "STOPPED";
          }
          else
          {
            newEvent[ifName.c_str()]["status"] = "STARTED";
            newEvent[ifName.c_str()]["start_addr"] = LastSearch.StartAddr;
            newEvent[ifName.c_str()]["stop_addr"] = LastSearch.StopAddr;
            newEvent[ifName.c_str()]["progress"] = 100 - FillingRate();
          }

          std::string NewMqttEvent = newEvent.toStyledString();
          if (NewMqttEvent.size())
          {
            Message(ml::trace, "Send event: %s\n", NewMqttEvent.c_str());
            Mqtt.publish(nullptr, EventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
          }
        };

        if (type == "STATUS")
        {
          SendStatus();
        }
        else if (type == "START")
        {
          if (!message[ifName.c_str()].empty())
          {
            LastSearch.StartAddr = message[ifName.c_str()]["start_addr"].asInt();
            LastSearch.StopAddr = message[ifName.c_str()]["stop_addr"].asInt();

            std::list<std::size_t> baudrates;
            for (auto x : message[ifName.c_str()]["baudrates"])
            {
              baudrates.push_back(x.asInt());
            }

            this->Init(LastSearch.StartAddr, LastSearch.StopAddr, baudrates);
          }
          SendStatus();
        }
        else if (type == "STOP")
        {
          this->Release();
          SendStatus();
        }
        else
        {
          Message(ml::debug, "Temporary unsupported command type [%s]\n", type.c_str());
        }
      }
      catch (std::exception& e)
      {
        Message(ml::error, "Error: %s\n", e.what());
      }
    }
  }

  void MqttOnConnectCallback()
  {
    Mqtt.subscribe(nullptr, CommandsTopic.c_str());
  }

private:
  __disallow_copy_and_move(DeviceSearchEnumerator);

private:
  std::list<Device> DeviceList;
  size_t DeviceListCapacity = 0;
  mutable std::mutex DeviceListMutex;

  bool InitListFlag = false;

  Mqtt::Client Mqtt{"DevSearchEnum:" + Osdp::GetUuid(), true};

  std::string EventsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/device_search/events";
  std::string CommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/device_search/commands";

  struct
  {
    int StartAddr;
    int StopAddr;
  } LastSearch = {};
};

//-------------------------------------------------------------------------------------------------
class InputLineEnumerator
{
public:
  using LineNameType = std::string;

  struct LineConfig
  {
    std::string Device;
    std::string Address;
    bool LineControl = false;
  };

  using LinesConfigMap = std::map<LineNameType, LineConfig>;

public:
  InputLineEnumerator()
  {
    Reload();
  }
  virtual ~InputLineEnumerator() = default;

  bool Reload()
  {
    Init = false;
    try
    {
      Init = TryReload();
    }
    catch (std::exception& e)
    {
      Message(ml::warning, "Input Lines configuration error: %s\n", e.what());
    }

    return Init;
  }

  bool CheckLineControlMode(LineNameType name)
  {
    RetryReload();

    std::lock_guard<std::mutex> lk(LinesConfigMutex);
    return Lines.count(name) ? Lines[name].LineControl : false;
  }

protected:
  bool RetryReload()
  {
    if (!Init)
      Init = TryReload();

    return Init;
  }

  bool TryReload()
  {
    LinesConfigMap localLinesMap;
    bool error = false;

    try
    {
      Redis::Client rcli;
      rcli.SELECT(1);

      const std::list<std::string> managedSubdevices = {"/input"};

      // 1. Get a list of OSDP devices
      DeviceEnumerator DeviceEnum(true, false, true);
      DeviceEnum.ForEach([&](const DeviceEnumerator::Device& device) {
        for (const auto& s : device.Info.Subdevices)
        {
          for (const auto& x : managedSubdevices)
          {
            if (x == s.substr(0, x.size()))
            {
              const std::string address = rcli.HGET("device_subdev:" + device.Info.Uuid + ":" + s, "address");
              const std::string control = rcli.HGET("device_subdev:" + device.Info.Uuid + ":" + s, "control");
              if (!address.empty())
              {
                LineNameType lineName = device.Info.Address + address;
                LineConfig lineConfig;

                lineConfig.Device = device.Info.Address;
                lineConfig.Address = address;
                lineConfig.LineControl = (control == "1");

                Message(ml::debug, "add input line config: device = %d, address = %s, control(%s)\n", device.Addr,
                        address.c_str(), control.c_str());
                localLinesMap[lineName] = lineConfig;
              }
            }
          }
        }
      });
    }
    catch (std::exception& e)
    {
      Message(ml::warning, "Redis configuration error: %s\n", e.what());
      error = true;
    }

    if (!error)
    {
      std::lock_guard<std::mutex> lk(LinesConfigMutex);
      std::swap(localLinesMap, Lines);
    }

    return !error;
  }

private:
  __disallow_copy_and_move(InputLineEnumerator);

private:
  LinesConfigMap Lines;
  mutable std::mutex LinesConfigMutex;
  int Init = false;
};

//-------------------------------------------------------------------------------------------------
