/**
 * @file     biosmart.hpp
 * @brief
 * @details  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "runtime/task_config.h"

#include <devicesdk.h>
#include <proxe_cdefs.h>

#include <cstring>
#include <ctime>

#include <fstream>
#include <functional>
#include <iostream>
#include <list>
#include <map>
#include <string>
#include <thread>
#include <vector>

namespace Biosmart
{
struct Handle
{
  Handle()
  {
    _Handle = dsdk_create();
  }
  ~Handle()
  {
    dsdk_release(&_Handle);
  }
  operator DSDK_HANDLE()
  {
    return _Handle;
  }

private:
  DSDK_HANDLE _Handle;
};

struct HDevice
{
  HDevice(DSDK_HANDLE handle, DSDKTypes type, uint32_t serial)
  {
    _Handle = handle;
    _Hdev = dsdk_add_device(_Handle, type, serial);
    if (!_Hdev)
    {
      throw std::runtime_error("dsdk_add_device() failed");
    }
  }

  ~HDevice()
  {
    dsdk_remove_device(_Handle, _Hdev);
  }

  operator DSDK_HDEVICE()
  {
    return _Hdev;
  }

  int Connect(const std::string ip, uint16_t port = 20002, uint16_t timeout_s = 10)
  {
    return dsdk_connect(_Handle, _Hdev, ip.c_str(), port, timeout_s);
  }

  int Disconnect()
  {
    return dsdk_disconnect(_Handle, _Hdev);
  }

  int Init()
  {
    return dsdk_init_device(_Handle, _Hdev);
  }

  int Reset()
  {
    return dsdk_reset_device(_Handle, _Hdev);
  }

  std::string GetFirmwareVersion()
  {
    char version[DSDK_MAX_FIRMWARE_NAME_SIZE];
    int res = dsdk_get_firmware_version(_Handle, _Hdev, version);
    return res ? "" : version;
  }

  struct NetworkConfig
  {
    std::string Addr;
    uint16_t Port = 0;
    std::string Mask;
    std::string Gate;
    std::string Mac;
    bool empty()
    {
      return Addr.empty() && !Port && Mask.empty() && Gate.empty() && Mac.empty();
    }
  };
  NetworkConfig GetNetworkConfig()
  {
    NetworkConfig out;

    char addr[DSDK_MAX_HOST_ADDR_SIZE];
    uint16_t port;
    char mask[DSDK_MAX_HOST_ADDR_SIZE];
    char gate[DSDK_MAX_HOST_ADDR_SIZE];
    char mac[DSDK_MAC_ADDR_SIZE];
    int res = dsdk_get_network_config_full(_Handle, _Hdev, addr, &port, mask, gate, mac);

    if (!res)
    {
      out.Addr = addr;
      out.Port = port;
      out.Mask = mask;
      out.Gate = gate;
      out.Mac = mac;
    }

    return out;
  }

  int SetNetworkConfig(const NetworkConfig& conf)
  {
    return dsdk_set_network_config_full(_Handle, _Hdev, conf.Addr.size() ? conf.Addr.c_str() : nullptr, conf.Port,
                                        conf.Mask.size() ? conf.Mask.c_str() : nullptr,
                                        conf.Gate.size() ? conf.Gate.c_str() : nullptr,
                                        conf.Mac.size() ? conf.Mac.c_str() : nullptr);
  }

  int SyncTime()
  {
    DSDK_DATETIME dtm = {};

    time_t ltime = time(nullptr);
    tm* ltm = localtime(&ltime);

    dtm.year = ltm->tm_year + 1900;
    dtm.month = ltm->tm_mon + 1;
    dtm.day = ltm->tm_mday;
    dtm.hour = ltm->tm_hour;
    dtm.minute = ltm->tm_min;
    dtm.second = ltm->tm_sec;

    return dsdk_set_time(_Handle, _Hdev, &dtm);
  }

  using SYS_PARAM_ID = decltype(DSDK_SYS_PARAMETER::id);
  using SYS_PARAM_VALUE = decltype(DSDK_SYS_PARAMETER::value);
  std::map<SYS_PARAM_ID, SYS_PARAM_VALUE> GetSystemParamaters()
  {
    std::vector<DSDK_SYS_PARAMETER> prms(DSDK_MAX_PARAMETES_COUNT);
    int count;

    int res = dsdk_get_system_parameters(_Handle, _Hdev, reinterpret_cast<DSDK_SYS_PARAMETER*>(prms.data()), &count);
    if (res)
      return {};

    std::map<SYS_PARAM_ID, SYS_PARAM_VALUE> out;
    for (int i = 0; i < count; i++)
    {
      out[prms[i].id] = prms[i].value;
    }

    return out;
  }

  int SetSystemParamaters(std::map<SYS_PARAM_ID, SYS_PARAM_VALUE> values)
  {
    int count = values.size();
    std::vector<DSDK_SYS_PARAMETER> prms(count);
    int idx = 0;

    for (const auto& x : values)
    {
      prms[idx].id = x.first;
      prms[idx].value = x.second;
      idx++;
    }

    return dsdk_set_system_parameters(_Handle, _Hdev, reinterpret_cast<DSDK_SYS_PARAMETER*>(prms.data()), count);
  }

  std::map<SYS_PARAM_ID, SYS_PARAM_VALUE> GetDiagnostics()
  {
    std::vector<DSDK_SYS_PARAMETER> prms(DSDK_MAX_PARAMETES_COUNT);
    int count;

    int res = dsdk_get_diagnostics(_Handle, _Hdev, reinterpret_cast<DSDK_SYS_PARAMETER*>(prms.data()), &count);
    if (res)
      return {};

    std::map<SYS_PARAM_ID, SYS_PARAM_VALUE> out;
    for (int i = 0; i < count; i++)
    {
      out[prms[i].id] = prms[i].value;
    }

    return out;
  }

  std::list<DSDK_IO_EVENT> GetIoConfig()
  {
    std::vector<DSDK_IO_EVENT> evts(DSDK_MAX_IO_EVENT_COUNT);
    int count;

    int res = dsdk_get_io_config(_Handle, _Hdev, reinterpret_cast<DSDK_IO_EVENT*>(evts.data()), &count);
    if (res)
      return {};

    std::list<DSDK_IO_EVENT> out;
    for (int i = 0; i < count; i++)
    {
      out.push_back(evts[i]);
    }
    return out;
  }

  int SetIoConfig(std::list<DSDK_IO_EVENT> values)
  {
    int count = values.size();
    std::vector<DSDK_IO_EVENT> prms(count);
    int idx = 0;

    for (const auto& x : values)
    {
      prms[idx] = x;
      idx++;
    }

    return dsdk_set_io_config(_Handle, _Hdev, reinterpret_cast<DSDK_IO_EVENT*>(prms.data()), count);
  }

  int UpdateFirmware(const void* data, size_t size)
  {
    return dsdk_update_firmware(_Handle, _Hdev, data, size);
  }

  std::list<DSDK_LOG_RECORD> GetLogs(size_t maxcount = 10)
  {
    std::vector<DSDK_LOG_RECORD> logs(maxcount);
    int count;
    int res = dsdk_get_logs(_Handle, _Hdev, maxcount, reinterpret_cast<DSDK_LOG_RECORD*>(logs.data()), &count);
    if (res)
      return {};

    std::list<DSDK_LOG_RECORD> out;
    for (int i = 0; i < count; i++)
    {
      out.push_back(logs[i]);
    }

    return out;
  }

  std::list<DSDK_LOG_RECORD> GetLogCache(size_t maxcount = 10)
  {
    std::vector<DSDK_LOG_RECORD> logs(maxcount);
    int count;
    int res = dsdk_get_log_cache(_Handle, _Hdev, maxcount, reinterpret_cast<DSDK_LOG_RECORD*>(logs.data()), &count);
    if (res)
      return {};

    std::list<DSDK_LOG_RECORD> out;
    for (int i = 0; i < count; i++)
    {
      out.push_back(logs[i]);
    }

    return out;
  }

  struct UserData : public DSDK_USER_DATA
  {
    UserData()
    {
      reinterpret_cast<DSDK_USER_DATA&>(*this) = {};
    }
    void name(const std::string& val)
    {
      strncpy(DSDK_USER_DATA::name, val.c_str(), USER_NAME_LENGTH);
    }
    void surname(const std::string& val)
    {
      strncpy(DSDK_USER_DATA::surname, val.c_str(), USER_NAME_LENGTH);
    }
  };
  struct UserTemplate
  {
    UserTemplate()
    {
    }

    UserTemplate(const void* _data, size_t _size, int _finger_id = 0)
    {
      Data.assign(reinterpret_cast<const uint8_t*>(_data), reinterpret_cast<const uint8_t*>(_data) + _size);
      FingerId = _finger_id;
    }

    DSDK_USER_TEMPLATE c_data() const
    {
      DSDK_USER_TEMPLATE out;
      out.data = reinterpret_cast<void*>(Data.data());
      out.size = Data.size();
      out.finger_id = FingerId;
      return out;
    }

    bool empty()
    {
      return Data.empty();
    }

    int FingerId = 0;
    int Quality = 0;

  private:
    mutable std::vector<uint8_t> Data;
  };
  int AddUser(const UserData& userData, const std::list<UserTemplate>& userTemplates = {})
  {
    DSDK_USER_DATA cUserData = userData;
    cUserData.template_count = userTemplates.size();

    std::vector<DSDK_USER_TEMPLATE> cUserTemplates(userTemplates.size());
    int idx = 0;
    for (const auto& x : userTemplates)
    {
      cUserTemplates[idx] = x.c_data();
      idx++;
    }

    return dsdk_add_user(_Handle, _Hdev, &cUserData, cUserTemplates.size(), cUserTemplates.data());
  }

  int RemoveUser(uint32_t uid)
  {
    DSDK_USER_DATA cUserData = {};
    cUserData.uid = uid;

    return dsdk_remove_user(_Handle, _Hdev, &cUserData);
  }

  int BlockUser(uint32_t uid)
  {
    DSDK_USER_DATA cUserData = {};
    cUserData.uid = uid;

    return dsdk_block_user(_Handle, _Hdev, &cUserData);
  }

  int UnblockUser(uint32_t uid)
  {
    DSDK_USER_DATA cUserData = {};
    cUserData.uid = uid;

    return dsdk_unblock_user(_Handle, _Hdev, &cUserData);
  }

  int OpenRelay()
  {
    return dsdk_open_relay(_Handle, _Hdev);
  }

  int CloseRelay()
  {
    return dsdk_open_relay(_Handle, _Hdev);
  }

  std::string ScanCard()
  {
    uint32_t card;
    int res = dsdk_scan_card(_Handle, _Hdev, &card);
    if (res)
      return "";

    return std::to_string(card);
  }

  UserTemplate ScanBiometric()
  {
    uint8_t* cUserTemplate = nullptr;
    size_t sizeofcUserTemplate = 0;
    uint16_t quality;

    int res = dsdk_scan_biometric(_Handle, _Hdev, &quality, &cUserTemplate, &sizeofcUserTemplate);
    if (!res && cUserTemplate)
    {
      UserTemplate out(cUserTemplate, sizeofcUserTemplate);
      out.Quality = quality;

      dsdk_free_biometric(cUserTemplate);
      return out;
    }

    return {};
  }

private:
  DSDK_HANDLE _Handle;
  DSDK_HDEVICE _Hdev;
};

class Terminal
{
public:
  Terminal(const std::string host, uint16_t port, uint32_t serial)
    : Host(host)
    , Port(port)
    , Serial(serial)
  {
    StartBackgroundThread();
  }

  virtual ~Terminal()
  {
    StopBackgroundThread();
  }

  virtual DSDKTypes DeviceType() = 0;

private:
  void StartBackgroundThread()
  {
    StopBackgroundThread();

    BackgroundThreadRun = 1;
    BackgroundThread = std::thread(std::bind(&Terminal::BackgroundProcess, this));
  }

  void StopBackgroundThread()
  {
    if (BackgroundThread.joinable())
    {
      BackgroundThreadRun = 0;
      BackgroundThread.join();
    }
  }

  void BackgroundProcess()
  {
    while (BackgroundThreadRun)
    {
      std::this_thread::sleep_for(std::chrono::seconds(1));

      try
      {
        int res;
        Handle handle;
        HDevice hdev(handle, DeviceType(), Serial);
        hdev.Connect(Host);

        auto version = hdev.GetFirmwareVersion();
        if (!version.empty())
          Message(ml::info, "Version: %s\n", version.c_str());

        auto net = hdev.GetNetworkConfig();
        if (!net.empty())
          Message(ml::info, "Net config: %s %d %s %s %s\n", net.Addr.c_str(), net.Port, net.Mask.c_str(),
                  net.Gate.c_str(), net.Mac.c_str());

        hdev.SyncTime();

        auto sysparams = hdev.GetSystemParamaters();
        if (!sysparams.empty())
        {
          for (const auto& x : sysparams)
          {
            Message(ml::debug, "sys param: %d %d\n", x.first, x.second);
          }
        }

        hdev.SetSystemParamaters({{0, 0}});

        auto diagnostics = hdev.GetDiagnostics();
        if (!diagnostics.empty())
        {
          for (const auto& x : diagnostics)
          {
            Message(ml::debug, "diagnostic value: %d %d\n", x.first, x.second);
          }
        }

        auto ioconfig = hdev.GetIoConfig();
        if (!ioconfig.empty())
        {
          for (const auto& x : ioconfig)
          {
            Message(ml::debug, "io config: %d %d %d %d %d %d\n", x.device, x.out, x.event, x.start_value, x.period,
                    x.count);
          }
        }

        auto logs = hdev.GetLogs();
        if (!logs.empty())
        {
          for (const auto& x : logs)
          {
            Message(ml::debug, "log: %d %d %d\n", x.serial, x.user, x.event);
          }
        }

        auto logcache = hdev.GetLogCache();
        if (!logcache.empty())
        {
          for (const auto& x : logcache)
          {
            Message(ml::debug, "log cache: %d %d %d\n", x.serial, x.user, x.event);
          }
        }

        std::this_thread::sleep_for(std::chrono::seconds(1));

        auto card = hdev.ScanCard();
        Message(ml::info, "Scanned card code [%s]\n", card.c_str());

        std::this_thread::sleep_for(std::chrono::seconds(1));

        std::list<Biosmart::HDevice::UserTemplate> biometrics;

        while (true)
        {
          auto bio = hdev.ScanBiometric();
          if (bio.empty())
          {
            break;
          }
          else
          {
            Message(ml::info, "Scanned biometric templates (%s, %d, %d)\n", bio.empty() ? "empty" : "full",
                    bio.FingerId, bio.Quality);
            biometrics.push_back(bio);
          }
        }

        Message(ml::info, "Scanned %d biometric templates\n", biometrics.size());

        std::this_thread::sleep_for(std::chrono::seconds(1));

        Biosmart::HDevice::UserData user1;
        user1.uid = 999;
        user1.name("name");
        user1.surname("surname");
        user1.card = std::stol(card.c_str());
        res = hdev.AddUser(user1, biometrics);
        if (res)
          Message(ml::error, "Failed to add user %d (err = %d)\n", user1.uid, res);

        // hdev.OpenRelay();
        // std::this_thread::sleep_for(std::chrono::seconds(1));
        // hdev.CloseRelay();

        Message(ml::info, "Configuration is complete\n");

        std::this_thread::sleep_for(std::chrono::seconds(30));

        res = hdev.RemoveUser(999);
        if (res)
          Message(ml::error, "Failed to remove user %d\n", 999);
        else
          Message(ml::debug, "User %d removed\n", 999);

        std::this_thread::sleep_for(std::chrono::seconds(30));
      }
      catch (std::exception& e)
      {
        Message(ml::error, "Biosmart thread exception: %s\n", e.what());
      }
    }
  }

private:
  std::thread BackgroundThread;
  int BackgroundThreadRun = 0;

  const std::string Host;
  const uint16_t Port;
  const uint32_t Serial;
};

class _5M : public Terminal
{
public:
  using Terminal::Terminal;

  virtual DSDKTypes DeviceType() override
  {
    return DSDK_Type_Biosmart_5M;
  }
};

class _Quasar : public Terminal
{
public:
  using Terminal::Terminal;

  virtual DSDKTypes DeviceType() override
  {
    return DSDK_Type_Biosmart_Quasar;
  }
};

//-------------------------------------------------------------------------------------------------
} // namespace Biosmart

//-------------------------------------------------------------------------------------------------
