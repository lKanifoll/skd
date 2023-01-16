/**
 * @file     biosmart.hpp
 * @brief
 * @details  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "bio_common.h"

#include "common/task_config.h"

#include <bs4_cdefs.h>
#include <bs5m_cdefs.h>
#include <bsquasar_cdefs.h>
#include <devicesdk.h>

#include <cstring>
#include <ctime>

#include <fstream>
#include <functional>
#include <iostream>
#include <list>
#include <map>
#include <set>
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

  std::list<DSDK_DEVICE> Search(int count = 255)
  {
    std::list<DSDK_DEVICE> out;
    std::vector<DSDK_DEVICE> devices(count);
    int res = dsdk_search_devices(_Handle, &devices[0], &count);
    if (0 == res || DSDK_ERR_TOO_BIG == res)
    {
      for (int i = 0; i < count; i++)
      {
        out.push_back(devices[i]);
      }
    }
    return out;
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

  int Connect(const std::string ip, uint16_t port = 20002, uint16_t timeout_s = 10) const
  {
    return RefreshLinkStatus(dsdk_connect(_Handle, _Hdev, ip.c_str(), port, timeout_s));
  }

  int Disconnect() const
  {
    return dsdk_disconnect(_Handle, _Hdev);
  }

  int Init() const
  {
    return RefreshLinkStatus(dsdk_init_device(_Handle, _Hdev));
  }

  int Reset() const
  {
    return RefreshLinkStatus(dsdk_reset_device(_Handle, _Hdev));
  }

  std::string GetFirmwareVersion() const
  {
    char version[DSDK_MAX_FIRMWARE_NAME_SIZE];
    int res = dsdk_get_firmware_version(_Handle, _Hdev, version);
    RefreshLinkStatus(res);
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
  NetworkConfig GetNetworkConfig() const
  {
    NetworkConfig out;

    char addr[DSDK_MAX_HOST_ADDR_SIZE];
    uint16_t port;
    char mask[DSDK_MAX_HOST_ADDR_SIZE];
    char gate[DSDK_MAX_HOST_ADDR_SIZE];
    char mac[DSDK_MAC_ADDR_SIZE];
    int res = dsdk_get_network_config_full(_Handle, _Hdev, addr, &port, mask, gate, mac);
    RefreshLinkStatus(res);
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

  int SetNetworkConfig(const NetworkConfig& conf) const
  {
    auto res = dsdk_set_network_config_full(_Handle, _Hdev, conf.Addr.size() ? conf.Addr.c_str() : nullptr, conf.Port,
                                            conf.Mask.size() ? conf.Mask.c_str() : nullptr,
                                            conf.Gate.size() ? conf.Gate.c_str() : nullptr,
                                            conf.Mac.size() ? conf.Mac.c_str() : nullptr);
    return RefreshLinkStatus(res);
  }

  int SyncTime() const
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

    return RefreshLinkStatus(dsdk_set_time(_Handle, _Hdev, &dtm));
  }

  using SYS_PARAM_ID = decltype(DSDK_SYS_PARAMETER::id);
  using SYS_PARAM_VALUE = decltype(DSDK_SYS_PARAMETER::value);
  std::map<SYS_PARAM_ID, SYS_PARAM_VALUE> GetSystemParamaters() const
  {
    std::vector<DSDK_SYS_PARAMETER> prms(DSDK_MAX_PARAMETES_COUNT);
    int count;

    int res = dsdk_get_system_parameters(_Handle, _Hdev, reinterpret_cast<DSDK_SYS_PARAMETER*>(prms.data()), &count);
    RefreshLinkStatus(res);
    if (res)
      return {};

    std::map<SYS_PARAM_ID, SYS_PARAM_VALUE> out;
    for (int i = 0; i < count; i++)
    {
      out[prms[i].id] = prms[i].value;
    }

    return out;
  }

  int SetSystemParamaters(std::map<SYS_PARAM_ID, SYS_PARAM_VALUE> values) const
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

    auto res = dsdk_set_system_parameters(_Handle, _Hdev, reinterpret_cast<DSDK_SYS_PARAMETER*>(prms.data()), count);
    return RefreshLinkStatus(res);
  }

  std::map<SYS_PARAM_ID, SYS_PARAM_VALUE> GetDiagnostics() const
  {
    std::vector<DSDK_SYS_PARAMETER> prms(DSDK_MAX_PARAMETES_COUNT);
    int count;

    int res = dsdk_get_diagnostics(_Handle, _Hdev, reinterpret_cast<DSDK_SYS_PARAMETER*>(prms.data()), &count);
    RefreshLinkStatus(res);
    if (res)
      return {};

    std::map<SYS_PARAM_ID, SYS_PARAM_VALUE> out;
    for (int i = 0; i < count; i++)
    {
      out[prms[i].id] = prms[i].value;
    }

    return out;
  }

  std::list<DSDK_IO_EVENT> GetIoConfig() const
  {
    std::vector<DSDK_IO_EVENT> evts(DSDK_MAX_IO_EVENT_COUNT);
    int count;

    int res = dsdk_get_io_config(_Handle, _Hdev, reinterpret_cast<DSDK_IO_EVENT*>(evts.data()), &count);
    RefreshLinkStatus(res);
    if (res)
      return {};

    std::list<DSDK_IO_EVENT> out;
    for (int i = 0; i < count; i++)
    {
      out.push_back(evts[i]);
    }
    return out;
  }

  int SetIoConfig(std::list<DSDK_IO_EVENT> values) const
  {
    int count = values.size();
    std::vector<DSDK_IO_EVENT> prms(count);
    int idx = 0;

    for (const auto& x : values)
    {
      prms[idx] = x;
      idx++;
    }

    auto res = dsdk_set_io_config(_Handle, _Hdev, reinterpret_cast<DSDK_IO_EVENT*>(prms.data()), count);
    return RefreshLinkStatus(res);
  }

  int UpdateFirmware(const void* data, size_t size) const
  {
    return RefreshLinkStatus(dsdk_update_firmware(_Handle, _Hdev, data, size));
  }

  std::list<DSDK_LOG_RECORD> GetLogs(size_t maxcount = 10) const
  {
    std::vector<DSDK_LOG_RECORD> logs(maxcount);
    int count;
    int res = dsdk_get_logs(_Handle, _Hdev, maxcount, reinterpret_cast<DSDK_LOG_RECORD*>(logs.data()), &count);
    RefreshLinkStatus(res);
    if (res)
      return {};

    std::list<DSDK_LOG_RECORD> out;
    for (int i = 0; i < count; i++)
    {
      out.push_back(logs[i]);
    }

    return out;
  }

  std::list<DSDK_LOG_RECORD> GetLogCache(size_t maxcount = 10) const
  {
    std::vector<DSDK_LOG_RECORD> logs(maxcount);
    int count;
    int res = dsdk_get_log_cache(_Handle, _Hdev, maxcount, reinterpret_cast<DSDK_LOG_RECORD*>(logs.data()), &count);
    RefreshLinkStatus(res);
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

    UserTemplate(const std::string& _data, size_t _size, int _finger_id = 0, bool base64 = false)
    {
      if (base64)
      {
        auto res = Bio::decode64(_data);
        Data.assign(res.begin(), res.end());
      }
      else
      {
        Data.assign(_data.begin(), _data.end());
      }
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

    bool empty() const
    {
      return Data.empty();
    }

    std::string to_base64() const
    {
      return Bio::encode64({Data.begin(), Data.end()});
    }

    int FingerId = 0;
    int Quality = 0;

  private:
    mutable std::vector<uint8_t> Data;
  };
  int AddUser(const UserData& userData, const std::list<UserTemplate>& userTemplates = {}) const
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

    auto res = dsdk_add_user(_Handle, _Hdev, &cUserData, cUserTemplates.size(), cUserTemplates.data(), 0, nullptr);
    return RefreshLinkStatus(res);
  }

  int RemoveUser(uint32_t uid) const
  {
    DSDK_USER_DATA cUserData = {};
    cUserData.uid = uid;

    auto res = dsdk_remove_user(_Handle, _Hdev, &cUserData);
    return RefreshLinkStatus(res);
  }

  int BlockUser(uint32_t uid) const
  {
    DSDK_USER_DATA cUserData = {};
    cUserData.uid = uid;

    auto res = dsdk_block_user(_Handle, _Hdev, &cUserData);
    return RefreshLinkStatus(res);
  }

  int UnblockUser(uint32_t uid) const
  {
    DSDK_USER_DATA cUserData = {};
    cUserData.uid = uid;

    auto res = dsdk_unblock_user(_Handle, _Hdev, &cUserData);
    return RefreshLinkStatus(res);
  }

  int OpenRelay() const
  {
    return RefreshLinkStatus(dsdk_open_relay(_Handle, _Hdev));
  }

  int CloseRelay() const
  {
    return RefreshLinkStatus(dsdk_open_relay(_Handle, _Hdev));
  }

  std::string ScanCard() const
  {
    uint32_t card;
    int res = dsdk_scan_card(_Handle, _Hdev, &card);
    RefreshLinkStatus(res);
    if (res)
      return "";

    return std::to_string(card);
  }

  UserTemplate ScanBiometric() const
  {
    uint8_t* cUserTemplate = nullptr;
    size_t sizeofcUserTemplate = 0;
    uint16_t quality;

    int res = dsdk_scan_biometric(_Handle, _Hdev, &quality, &cUserTemplate, &sizeofcUserTemplate);
    RefreshLinkStatus(res);
    if (!res && cUserTemplate)
    {
      UserTemplate out(cUserTemplate, sizeofcUserTemplate);
      out.Quality = quality;

      dsdk_free_biometric(cUserTemplate);
      return out;
    }

    return {};
  }

  bool GetLinkStatus() const
  {
    if (LastResponseCode == DSDK_ERR_TIMEOUT || LastResponseCode == DSDK_ERR_NOT_OPENED)
      return false;
    return (Bio::GetTickCountMs() - LastValidResponseTimeMs) < MaxPollIntervalMs;
  }

private:
  int RefreshLinkStatus(const int status = DSDK_ERR_OK) const
  {
    if (status == DSDK_ERR_OK)
      LastValidResponseTimeMs = Bio::GetTickCountMs();
    LastResponseCode = status;
    return status;
  }

private:
  DSDK_HANDLE _Handle;
  DSDK_HDEVICE _Hdev;

  mutable int LastResponseCode = 0;
  mutable uint64_t LastValidResponseTimeMs = 0;
  const uint64_t MaxPollIntervalMs = 5000;
};

class Terminal
{
public:
  Terminal(const std::string uuid, const std::string host, uint16_t port, uint32_t serial)
    : Uuid(uuid)
    , Host(host)
    , Port(port)
    , Serial(serial)
  {
    StartBackgroundThread();
  }

  virtual ~Terminal()
  {
    Message(ml::info, "Destroy terminal handler %s\n", Uuid.c_str());
    /* Call the function in a derived class destructor to prevent pure virtual function calls
    StopBackgroundThread();*/
  }

  virtual DSDKTypes DeviceType() = 0;
  virtual std::string DeviceTypeStr() = 0;

  const std::string Uuid;
  const std::string Host;
  const uint16_t Port;
  const uint32_t Serial;

protected:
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

  void BackgroundProcess();

  virtual void InitSystemParameters(const HDevice& hdev) = 0;

  virtual std::string StringsFormat()
  {
    return "UTF-8";
  }

  virtual void InitTimeSleep()
  {
    return;
  }

  virtual bool isAccessDeniedEvent(const DSDK_LOG_RECORD& e)
  {
    return (e.user == 0 || e.user == -1) && e.event == 56;
  }

  bool IsTemplateCompatible(const std::string& deviceType)
  {
    const std::vector<std::set<std::string>> compatibility = {
        {"BioSmart 5M", "BioSmart 4", "BioSmart WTC2"}, {"BioSmart Quasar"}, {"BioSmart PV-WTC"}};

    if (CompatibleTemplates.empty())
    {
      for (const auto& x : compatibility)
      {
        if (x.count(DeviceTypeStr()))
        {
          CompatibleTemplates = x;
        }
      }
    }

    return CompatibleTemplates.count(deviceType) > 0;
  };

private:
  std::thread BackgroundThread;
  int BackgroundThreadRun = 0;

  std::set<std::string> CompatibleTemplates;

private:
  __disallow_copy_and_move(Terminal);
};

class _5M : public Terminal
{
public:
  using Terminal::Terminal;

  ~_5M()
  {
    StopBackgroundThread();
  }

  virtual DSDKTypes DeviceType() override
  {
    return DSDK_Type_Biosmart_5M;
  }

  virtual std::string DeviceTypeStr() override
  {
    return "BioSmart 5M";
  }

  void InitSystemParameters(const HDevice& hdev) override
  {
    hdev.SetSystemParamaters({{BS5M_SYS_KEY_IDENT_TYPE, BS5M_SYS_KEY_IDENT_TYPE_CARD_OR_FINGER},
                              {BS5M_SYS_KEY_WIEGAND_OUT_MODE, BS5M_SYS_KEY_WIEGAND_OUT_MODE_32}});
  }
};

class _Quasar : public Terminal
{
public:
  using Terminal::Terminal;

  ~_Quasar()
  {
    StopBackgroundThread();
  }

  virtual DSDKTypes DeviceType() override
  {
    return DSDK_Type_Biosmart_Quasar;
  }

  virtual std::string DeviceTypeStr() override
  {
    return "BioSmart Quasar";
  }

  virtual void InitSystemParameters(const HDevice& hdev) override
  {
    //hdev.SetSystemParamaters({{BSQ_SYS_KEY_WIEGAND_OUT_MODE, BSQ_WIEGAND_OUT_MODE_W32},
    //                          {BSQ_SYS_KEY_WIEGAND_OUT_TYPE, BSQ_WIEGAND_OUT_TYPE_CARD}});
  }

  virtual bool isAccessDeniedEvent(const DSDK_LOG_RECORD& e) override
  {
    return (e.user == 0 || e.user == -1) && e.event == 62;
  }
};

class _4 : public Terminal
{
public:
  using Terminal::Terminal;

  ~_4()
  {
    StopBackgroundThread();
  }

  virtual DSDKTypes DeviceType() override
  {
    return DSDK_Type_Biosmart_4;
  }

  virtual std::string DeviceTypeStr() override
  {
    return "BioSmart 4";
  }

  void InitSystemParameters(const HDevice& hdev) override
  {
    hdev.SetSystemParamaters({{BS4_SYS_KEY_IDENT_TYPE, BS4_SYS_KEY_IDENT_TYPE_TEMPL_OR_CARD},
                              {BS4_SYS_KEY_WIEGAND_OUT_MODE, BS4_SYS_KEY_WIEGAND_OUT_MODE_32},
                              {BS4_SYS_KEY_WIEGAND_OUT_DATATYPE, BS4_SYS_KEY_WIEGAND_OUT_DATATYPE_UID_CARDID}});
  }
};

class _WTC2 : public Terminal
{
public:
  using Terminal::Terminal;

  ~_WTC2()
  {
    StopBackgroundThread();
  }

  virtual DSDKTypes DeviceType() override
  {
    return DSDK_Type_Biosmart_WTC2;
  }

  virtual std::string DeviceTypeStr() override
  {
    return "BioSmart WTC2";
  }

  void InitSystemParameters(const HDevice& hdev) override
  {
    hdev.SetSystemParamaters({{21 /*wiegand mode*/, 2 /*32 bit*/}});
  }

  virtual std::string StringsFormat() override
  {
    return "WINDOWS-1251";
  }
};

class _PVWTC2 : public Terminal
{
public:
  using Terminal::Terminal;

  ~_PVWTC2()
  {
    StopBackgroundThread();
  }

  virtual DSDKTypes DeviceType() override
  {
    return DSDK_Type_Biosmart_PVWTC2;
  }

  virtual std::string DeviceTypeStr() override
  {
    return "BioSmart PV-WTC";
  }

  virtual void InitTimeSleep() override
  {
    std::this_thread::sleep_for(std::chrono::seconds(10));
  }

  virtual void InitSystemParameters(const HDevice& hdev) override
  {
    /*hdev.SetSystemParamaters({{BS4_SYS_KEY_IDENT_TYPE, BS4_SYS_KEY_IDENT_TYPE_TEMPL_OR_CARD},
                              {BS4_SYS_KEY_WIEGAND_OUT_MODE, BS4_SYS_KEY_WIEGAND_OUT_MODE_32},
                              {BS4_SYS_KEY_WIEGAND_OUT_DATATYPE, BS4_SYS_KEY_WIEGAND_OUT_DATATYPE_UID_CARDID}});*/
  }

  virtual bool isAccessDeniedEvent(const DSDK_LOG_RECORD& e) override
  {
    return (e.user == 0 || e.user == -1) && e.event == 65;
  }
};

//-------------------------------------------------------------------------------------------------
} // namespace Biosmart

//-------------------------------------------------------------------------------------------------
