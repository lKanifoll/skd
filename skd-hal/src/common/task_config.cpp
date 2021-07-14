/**
 * @file     task_config.cpp
 * @brief
 * @details  Copyright (c) 2018-2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "task_config.h"

#include <fcntl.h>
#include <sys/resource.h>
#include <sys/stat.h>
#include <unistd.h>

#include <csignal>
#include <cstdarg>
#include <cstring>

#include <algorithm>
#include <fstream>
#include <thread>

//-------------------------------------------------------------------------------------------------
/// Software version
#ifndef PACKAGE_VERSION
#define PACKAGE_VERSION "1.0"
#endif // PACKAGE_VERSION

#ifndef BUILD_NUMBER
#define BUILD_NUMBER 0
#endif // BUILD_NUMBER

//-------------------------------------------------------------------------------------------------
#define _Q(x) #x
#define __Q(x) _Q(x)

//-------------------------------------------------------------------------------------------------
/// Name of lock-file
static const std::string LockFilename = "/var/run/skd_hal.pid";

//-------------------------------------------------------------------------------------------------
const char* TaskConfig::SoftwareVersion() const
{
  return PACKAGE_VERSION "." __Q(BUILD_NUMBER);
}

//-------------------------------------------------------------------------------------------------
const char* TaskConfig::SoftwareInfo() const
{
  return "Version " PACKAGE_VERSION "." __Q(BUILD_NUMBER) ", date: " __DATE__ " " __TIME__ ", gcc: " __VERSION__
                                                          ", host: " __Q(DHOSTNAME);
}

//-------------------------------------------------------------------------------------------------
const char* TaskConfig::Usage() const
{
#define HELP_STR(str) "\t" str "\n"
  // clang-format off
  return  "[-v] [-h] ...\n"
          "\n"
          "The Hardware abstraction Layer for the Access Control System\n"
          "\n"
          "Options:\n"
          HELP_STR("-c, --config FILENAME         set configuration file name [def: config.json]")
          HELP_STR("-V, --vendors-config FILENAME set vendors configuration file name [def: vendors-config.json]")
          HELP_STR("-I, --id MACHINE_ID           set machine id [def: 221177ee-f8a8-4ddb-9c9b-cbef37d2e4b1]")
          HELP_STR("-C, --ch CHANNEL_ID           set logical channel id [def: 1]")
          HELP_STR("-r, --retries NUM             set max number of command retries [def: 2]")
          HELP_STR("-L, --max-link-errors NUM     set max number of errors for update link status [def: 3]")
          HELP_STR("-t, --bus-timeout MS          set OSDP bus timeout, ms [def: 0]")
          HELP_STR("-b, --bus-baudrate BAUDRATE   set OSDP bus baudrate [def: 115200]")
          HELP_STR("-T, --rw-delay-timeout MS     set OSDP read/write timeout, ms [def: 200]")
          HELP_STR("-z, --disable-zero-device     disable polling for on-board STM32")
          HELP_STR("-a, --disable-arbitration     disable half-duplex arbitration logic")
          HELP_STR("-Z, --zero-device-poll-interval")
          HELP_STR("                              set the polling interval for on-board STM32, ms [def: 10]")
          HELP_STR("    --sc-only                 always trying to using a secure channel")
          HELP_STR("    --mkd-fw-dec FILENAME     set MKD firmware package decoder")
          HELP_STR("    --locale LANG             set locale settings (eng, rus) [def: eng]")
          HELP_STR("    --stat                    print statistics")
          "\n"
          "Advanced options:\n"
          HELP_STR("-d, --as-daemon               run in daemon mode") 
          HELP_STR("-s, --stack-size SIZE         set size of stack in bytes") 
          HELP_STR("-m, --mem-limit SIZE          set virtual memory limit in bytes") 
          HELP_STR("-n, --num-files NUM           set maximum number of open files") 
          HELP_STR("    --verbose LVL             set verbosity level [def: 0]") 
          HELP_STR("    --change-verbosity        increment verbosity level for the running process") 
          HELP_STR("-u                            unbuffered out") 
          HELP_STR("-h, --help                    print this help") 
          HELP_STR("-i, --info                    about the program") 
          HELP_STR("-v                            print version")
          "";
  // clang-format on
#undef HELP_STR
}

//-------------------------------------------------------------------------------------------------
int TaskConfig::SetRuntimeLimit(size_t type, size_t value) const
{
  struct rlimit lim;
  if (int err = getrlimit(type, &lim))
  {
    Message(ml::error, "getrlimit() %s\n", strerror(errno));
    return err;
  }
  else
  {
    lim.rlim_cur = value;
    if (int err = setrlimit(type, &lim))
    {
      Message(ml::error, "setrlimit() %s\n", strerror(errno));
      return err;
    }
  }
  return 0;
}

//-------------------------------------------------------------------------------------------------
int TaskConfig::SetStackSizeLimit(size_t value) const
{
  if (int ret = SetRuntimeLimit(RLIMIT_STACK, value))
  {
    return ret;
  }

  Message(ml::warning, "Stack size was set to %zu bytes\n", value);
  return 0;
}

//-------------------------------------------------------------------------------------------------
int TaskConfig::SetVirtualMemoryLimit(size_t value) const
{
  if (int ret = SetRuntimeLimit(RLIMIT_AS, value))
  {
    return ret;
  }

  Message(ml::warning, "Memory limit was set to %zu bytes\n", value);
  return 0;
}

//-------------------------------------------------------------------------------------------------
int TaskConfig::SetNumberOfFilesLimit(size_t value) const
{
  if (int ret = SetRuntimeLimit(RLIMIT_NOFILE, value))
  {
    return ret;
  }

  Message(ml::warning, "Max number of open files value was set to %zu\n", value);
  return 0;
}

//-------------------------------------------------------------------------------------------------
void TaskConfig::SignalHandler(int sig)
{
  switch (sig)
  {
  case SIGINT:
    ::Message(ml::error, "SIGINT signal\n");
    RootEntry::Instance()->TaskOnFlag = 0;
    static int intCnt;
    if (++intCnt > 2)
      exit(0);
    break;
  case SIGHUP:
    ::Message(ml::warning, "SIGNUP signal\n");
    break;
  case SIGABRT:
    ::Message(ml::error, "SIGABRT signal\n");
    exit(0);
    break;
  case SIGTERM:
    ::Message(ml::error, "SIGTERM signal\n");
    exit(0);
    break;
  case SIGUSR1:
    size_t lvl = (RootEntry::Instance()->VerboseLevel + 1) % static_cast<size_t>(MessageLevel::max);
    RootEntry::Instance()->VerboseLevel = lvl;
    ::Message(static_cast<MessageLevel>(lvl), "--- Change the verbosity level ---\n");
    break;
  }
}

//-------------------------------------------------------------------------------------------------
int TaskConfig::CheckAndLockProcess() const
{
  std::string lockfile = LockFilename + "." + std::to_string(RootEntry::Instance()->Settings().ChannelId);

  int lockFd = open(lockfile.c_str(), O_RDWR | O_CREAT, 0640);
  if (lockFd >= 0)
  {
    if (lockf(lockFd, F_TLOCK, 0) < 0)
    {
      char pidStr[10];
      size_t res = read(lockFd, pidStr, sizeof(pidStr)); // Read PID from lockfile
      int pid_val = 0;
      sscanf(pidStr, "%d", &pid_val);
      return pid_val;
    }
    else
    {
      char pidStr[10];
      snprintf(pidStr, sizeof(pidStr), "%d\n", getpid());
      size_t res = write(lockFd, pidStr, strlen(pidStr)); // Write PID to lockfile
    }
  }
  else
  {
    Message(ml::error, "Can't create lock file\n");
  }
  return 0;
}

//-------------------------------------------------------------------------------------------------
int TaskConfig::SwitchToDaemonMode() const
{
  if (int pid = fork())
  {
    if (pid < 0)
    {
      Message(ml::error, "fork() %s\n", strerror(errno));
      exit(1);
    }
    exit(0);
  }
  else
  {
    std::this_thread::sleep_for(std::chrono::milliseconds(100)); // timeout for work with lock file
    Message(ml::warning, "Switching to the daemon mode\n");

    // 1. New process group
    setsid();

    // 2. Close stdin, stdout, stderr
    close(STDIN_FILENO);
    close(STDOUT_FILENO);
    close(STDERR_FILENO);

    // 3. Open stdin, stdout, stderr
    !dup(dup(open("/dev/null", O_RDWR)));

    // 4. Set newly created file permissions
    umask(027);

    // 5. Working directory
    // 6. Lockfile
    CheckAndLockProcess();

    // 7. Signals
    // 8. Logging
  }
  return 0;
}

//-------------------------------------------------------------------------------------------------
int TaskConfig::ParseInputArgs(int argc, const char* const* argv)
{
  if (!argc || !argv)
    return -1;

  // Convert input parameters to
  std::vector<std::string> argvs(&argv[0], &argv[argc]);

  auto nonull_int = [](std::string& str, size_t endidx = 0) -> long {
    try
    {
      long res = std::stol(str, &endidx);
      return endidx == str.size() ? res : 0;
    }
    catch (const std::exception&)
    { // std::invalid_argument, std::out_of_range
      return 0;
    }
  };

  argvs.push_back(""); // Add the fictive argument for successfull access to an after-the-last value

  // Parse input data
  for (int i = 1; i < argc; ++i)
  {
    if ("-v" == argvs[i])
    {
      printf("%s\n", this->SoftwareVersion());
      exit(0);
    }
    else if ("-i" == argvs[i] || "--info" == argvs[i])
    {
      printf("%s\n", this->SoftwareInfo());
      exit(0);
    }
    else if ("-u" == argvs[i])
    {
      this->UserConfig.UnbufferedOut = true;
    }
    else if ("-h" == argvs[i] || "--help" == argvs[i])
    {
      printf("\nUsage: %s %s\n", argvs[0].c_str(), this->Usage());
      exit(0);
    }
    else if ("-d" == argvs[i] || "--as-daemon" == argvs[i])
    {
      this->DaemonMode = 1;
    }
    else if ("-s" == argvs[i] || "--stack-size" == argvs[i])
    {
      this->StackSizeLimit = nonull_int(argvs[i + 1]);
    }
    else if ("-m" == argvs[i] || "--mem-limit" == argvs[i])
    {
      this->VirtualMemoryLimit = nonull_int(argvs[i + 1]);
    }
    else if ("-n" == argvs[i] || "--num-files" == argvs[i])
    {
      this->NumberOfFilesLimit = nonull_int(argvs[i + 1]);
    }
    else if ("--verbose" == argvs[i])
    {
      this->VerboseLevel = nonull_int(argvs[i + 1]);
    }
    else if ("--change-verbosity" == argvs[i])
    {
      this->ChangeVerboseLevel = 1;
    }
    else if ("-c" == argvs[i] || "--config" == argvs[i])
    {
      this->UserConfig.MainConfigFile = argvs[i + 1];
    }
    else if ("-V" == argvs[i] || "--vendors-config" == argvs[i])
    {
      this->UserConfig.VendorsConfigFile = argvs[i + 1];
    }
    else if ("-I" == argvs[i] || "--id" == argvs[i])
    {
      this->UserConfig.MachineId = argvs[i + 1];
    }
    else if ("-C" == argvs[i] || "--ch" == argvs[i])
    {
      this->UserConfig.ChannelId = nonull_int(argvs[i + 1]);
    }
    else if ("-r" == argvs[i] || "--retries" == argvs[i])
    {
      this->UserConfig.NumberOfCommandRetries = nonull_int(argvs[i + 1]);
    }
    else if ("-L" == argvs[i] || "--max-link-errors" == argvs[i])
    {
      this->UserConfig.NumberOfLinkErrors = nonull_int(argvs[i + 1]);
    }
    else if ("-z" == argvs[i] || "--disable-zero-device" == argvs[i])
    {
      this->UserConfig.PollZeroDevice = 0;
    }
    else if ("-a" == argvs[i] || "--disable-arbitration" == argvs[i])
    {
      this->UserConfig.HalfDuplexArbitration = 0;
    }
    else if ("-Z" == argvs[i] || "--zero-device-poll-interval" == argvs[i])
    {
      this->UserConfig.ZeroDevicePollInterval = nonull_int(argvs[i + 1]);
    }
    else if ("-t" == argvs[i] || "--bus-timeout" == argvs[i])
    {
      this->UserConfig.OsdpBusTimeoutMs = nonull_int(argvs[i + 1]);
      this->UserConfig.DefaultOsdpBusTimeoutMs = false;
    }
    else if ("-b" == argvs[i] || "--bus-baudrate" == argvs[i])
    {
      this->UserConfig.OsdpBusBaudrate = nonull_int(argvs[i + 1]);
      this->UserConfig.DefaultOsdpBusBaudrate = false;
    }
    else if ("-T" == argvs[i] || "--rw-delay-timeout" == argvs[i])
    {
      this->UserConfig.OsdpRwDelayTimeoutMs = nonull_int(argvs[i + 1]);
      this->UserConfig.DefaultOsdpRwDelayTimeoutMs = false;
    }
    else if ("--stat" == argvs[i])
    {
      this->UserConfig.Stats = 1;
    }
    else if ("--mkd-fw-dec" == argvs[i])
    {
      this->UserConfig.MkdFirmwareDecoder = argvs[i + 1];
    }
    else if ("--locale" == argvs[i])
    {
      this->UserConfig.Locale = argvs[i + 1];
    }
    else if ("--sc-only" == argvs[i])
    {
      this->UserConfig.SecureChannelOnly = true;
    }
  }

  return 0;
}

//-------------------------------------------------------------------------------------------------
int TaskConfig::CheckInputArgs() const
{
  int pid = CheckAndLockProcess();

  if (this->ChangeVerboseLevel)
  {
    if (pid && 0 == kill(pid, SIGUSR1))
    {
      printf("Change the verbosity level succeeded\n");
    }
    else
    {
      printf("Change the verbosity level failed\n");
      exit(1);
    }
    exit(0);
  }

  if (pid)
  {
    Message(ml::error, "Process is already running\n");
    Message(ml::error, "Maybe you need to use --ch option to change logical channel id\n");
    exit(1);
  }

  if (!this->UserConfig.MainConfigFile.size() || !std::ifstream(this->UserConfig.MainConfigFile).good())
  {
    Message(ml::error, "Configuration file not found\n");
    exit(1);
  }

  if (this->UserConfig.HalfDuplexArbitration && !this->UserConfig.PollZeroDevice)
  {
    Message(ml::error, "Half-duplex arbitration logic can only be active if zero-device is used\n");
    Message(ml::error, "Try using --disable-arbitration option\n");
    exit(1);
  }

  return 0;
}

//-------------------------------------------------------------------------------------------------
int TaskConfig::ApplyInputArgs()
{
  if (this->DaemonMode)
  {
    SwitchToDaemonMode();
    this->DaemonMode = -1; // for is_daemon() function
  }
  if (this->StackSizeLimit)
  {
    SetStackSizeLimit(this->StackSizeLimit);
  }
  if (this->VirtualMemoryLimit)
  {
    SetVirtualMemoryLimit(this->VirtualMemoryLimit);
  }
  if (this->NumberOfFilesLimit)
  {
    SetNumberOfFilesLimit(this->NumberOfFilesLimit);
  }
  if (this->UserConfig.UnbufferedOut)
  {
    setbuf(stdout, NULL);
  }

  signal(SIGINT, TaskConfig::SignalHandler);  // Interrupt signal
  signal(SIGHUP, TaskConfig::SignalHandler);  // Hangup signal
  signal(SIGABRT, TaskConfig::SignalHandler); // Abort signal
  signal(SIGTERM, TaskConfig::SignalHandler); // Software termination signal
  signal(SIGUSR1, TaskConfig::SignalHandler); // Change the verbisity kevel signal
  // signal(SIGCHLD, SIG_IGN);                   // Ignore child terminate signals

  return 0;
}

//-------------------------------------------------------------------------------------------------
int TaskConfig::PrintAboutInfo() const
{
  printf("%s\n", this->SoftwareInfo());
  return 0;
}

//-------------------------------------------------------------------------------------------------
int TaskConfig::SetThreadName(const std::string& name) const
{
  return pthread_setname_np(pthread_self(), name.c_str());
}

//-------------------------------------------------------------------------------------------------
int TaskConfig::SetThreadName(std::thread& t, const std::string& name) const
{
  return pthread_setname_np(t.native_handle(), name.c_str());
}

//-------------------------------------------------------------------------------------------------
bool TaskConfig::Message(MessageLevel level, MessageFormat mark, const char* fmt, ...) const
{
  if (static_cast<size_t>(level) > VerboseLevel)
    return false;

  if (fmt)
  {
    va_list args;
    va_start(args, fmt);
    if (MessageFormat::mark == mark)
    {
      size_t color[] = {196, 202, 214, 226, 228, 255};
      static_assert(static_cast<size_t>(MessageLevel::max) <= (sizeof color / sizeof color[0]),
                    "Invalid the color array size");
      fprintf(stdout, "\033[38;5;%zum<%zu> \033[0m", color[static_cast<size_t>(level)], static_cast<size_t>(level));
    }
    vfprintf(stdout, fmt, args);
    fflush(stdout);
    va_end(args);
  }

  return true;
}

//-------------------------------------------------------------------------------------------------
bool TaskConfig::Message(MessageLevel level, const char* fmt, ...) const
{
  bool res;
  va_list args;
  va_start(args, fmt);
  res = Message(level, MessageFormat::mark, fmt, args);
  va_end(args);
  return res;
}

//-------------------------------------------------------------------------------------------------
