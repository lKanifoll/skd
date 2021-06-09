/**
 * @file     task_config.h
 * @brief
 * @details  Copyright (c) 2018-2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "advanced/entry_point.hpp"

#include <string>
#include <thread>
#include <vector>

//-------------------------------------------------------------------------------------------------
/**
 *
 */
class TaskConfig
{
public:
  const char* SoftwareVersion() const;
  const char* SoftwareInfo() const;
  const char* Usage() const;

  int ParseInputArgs(int argc, const char* const* argv);
  int CheckInputArgs() const;
  int ApplyInputArgs();
  int PrintAboutInfo() const;

  int SetThreadName(const std::string& name) const;
  int SetThreadName(std::thread& t, const std::string& name) const;

  int TaskOn() const
  {
    return TaskOnFlag;
  }
  int IsDaemon() const
  {
    return (-1 == DaemonMode) ? 1 : 0;
  }

  enum class MessageLevel
  {
    error = 0,
    warning = 1,
    info = 2,
    debug = 3,
    io = 4,
    trace = 5,
    max
  };

  enum class MessageFormat
  {
    no_mark = 0,
    mark = 1
  };

  bool Message(MessageLevel level, const char* fmt = nullptr, ...) const;
  bool Message(MessageLevel level, MessageFormat mark, const char* fmt = nullptr, ...) const;

  struct UserConfigValues;
  const struct UserConfigValues& Settings() const
  {
    return UserConfig;
  }
  void SettingsSetOsdpBusTimeoutMs(size_t val)
  {
    UserConfig.OsdpBusTimeoutMs = val;
  }
  void SettingsSetOsdpRwDelayTimeoutMs(size_t val)
  {
    UserConfig.OsdpRwDelayTimeoutMs = val;
  }

  struct
  {
    size_t HalfDuplexArbitration;
    size_t CurrOsdpBusBaudrate;
    size_t ClearOsdpAppLayerCache;
    uint64_t LineBlockingTime;
  } UserData = {};

private:
  TaskConfig() = default;
  ~TaskConfig() = default;

  int CheckAndLockProcess() const;
  int SwitchToDaemonMode() const;
  int SetRuntimeLimit(size_t type, size_t value) const;
  int SetStackSizeLimit(size_t value) const;
  int SetVirtualMemoryLimit(size_t value) const;
  int SetNumberOfFilesLimit(size_t value) const;

  static void SignalHandler(int sig);

  size_t StackSizeLimit = 0;
  size_t VirtualMemoryLimit = 0;
  size_t NumberOfFilesLimit = 0;
  size_t VerboseLevel = 0;
  size_t ChangeVerboseLevel = 0;

  int DaemonMode = 0;
  int TaskOnFlag = 1;

  struct UserConfigValues
  {
    std::string MainConfigFile = "config.json";
    std::string VendorsConfigFile = "vendors-config.json";
    std::string MachineId = "221177ee-f8a8-4ddb-9c9b-cbef37d2e4b1";
    std::string MkdFirmwareDecoder = "";
    std::string Locale = "eng";
    size_t ChannelId = 1;
    size_t NumberOfCommandRetries = 2;
    size_t NumberOfLinkErrors = 3;
    size_t Stats = 0;
    size_t PollZeroDevice = 1;
    size_t ZeroDevicePollInterval = 10;
    size_t OsdpBusTimeoutMs = 0;
    size_t OsdpBusBaudrate = 115200;
    size_t OsdpRwDelayTimeoutMs = 200;
    size_t HalfDuplexArbitration = 1;
    bool DefaultOsdpBusTimeoutMs = true;
    bool DefaultOsdpBusBaudrate = true;
    bool DefaultOsdpRwDelayTimeoutMs = true;
    bool UnbufferedOut = false;
    bool SecureChannelOnly = false;
  } UserConfig;

  friend class EntryPoint<TaskConfig>;
};

//-------------------------------------------------------------------------------------------------
using RootEntry = EntryPoint<TaskConfig>;
using ml = TaskConfig::MessageLevel;
using mf = TaskConfig::MessageFormat;

//-------------------------------------------------------------------------------------------------
template <typename... Args> bool Message(ml level, Args&&... args)
{
  return RootEntry::Instance()->Message(level, mf::mark, std::forward<Args>(args)...);
}

//-------------------------------------------------------------------------------------------------
template <typename... Args> bool Message(ml level, mf mark, Args&&... args)
{
  return RootEntry::Instance()->Message(level, mark, std::forward<Args>(args)...);
}

//-------------------------------------------------------------------------------------------------
