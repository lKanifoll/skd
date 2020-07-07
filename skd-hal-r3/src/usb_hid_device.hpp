/**
 * @file     usb_hid_device.hpp
 * @brief    UsbHidDevice i/o module
 * @details  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include <jsoncpp/json/json.h>

#include <functional>
#include <mutex>
#include <thread>

#include <errno.h>

#include <hidapi/hidapi.h>

//-------------------------------------------------------------------------------------------------
template <size_t InternalBufferSize = 64> class UsbHidDevice
{
public:
  UsbHidDevice()
  {
    auto res = hid_init();
    if (res)
    {
      Message(ml::error, "Usb HID device failed (res: %d, error: %s)\n", res, strerror(errno));
      throw std::logic_error("Usb HID device failed");
    }
  }

  virtual ~UsbHidDevice()
  {
    Stop();
    hid_exit();
  }

  int Start(const Json::Value& jsonConfig)
  {
    if (0 != ParseHwSettings(jsonConfig))
      return 1;

    if (0 != SetHwSettings())
      return 1;

    BackgroundThread = std::thread(&UsbHidDevice::BackgroundThreadFunc, this);
    RootEntry::Instance()->SetThreadName(BackgroundThread, "R3:UsbHid:Io");
    return 0;
  }

  void Stop()
  {
    if (BackgroundThread.joinable())
    {
      BackgroundThreadRun = false;
      BackgroundThread.join();
    }

    ResetHwSettings();
  }

  void BindExternalParser(const std::function<void(const char* data, size_t size)>& callback)
  {
    ExternalParserCallback = callback;
  }

  void WriteData(const char* data, size_t size)
  {
    return DefaultWrite(data, size);
  }

private:
  void BackgroundThreadFunc()
  {
    int res;
    int ioErrCnt = 0;
    unsigned char inputBuffer[InternalBufferSize];

    BackgroundThreadRun = true;
    while (BackgroundThreadRun)
    {
      if (!HidDevHandle)
      {
        std::this_thread::sleep_for(std::chrono::milliseconds(100));
        continue;
      }

      if (0 < (res = hid_read(HidDevHandle, inputBuffer, InternalBufferSize)))
      {
        ioErrCnt = 0;

        auto readSize = res;
        if (ExternalParserCallback)
        {
          try
          {
            if (Message(ml::io, "->: "))
            {
              for (int i = 0; i < readSize; i++)
              {
                Message(ml::io, mf::no_mark, "%02X ", static_cast<unsigned char>(inputBuffer[i]));
              }
              Message(ml::io, mf::no_mark, "\n");
            }

            ExternalParserCallback(reinterpret_cast<char*>(inputBuffer), readSize);
          }
          catch (std::exception& e)
          {
            Message(ml::error, "[%s] Parse data exception: %s\n", __PRETTY_FUNCTION__, e.what());
          }
        }
        continue;
      }
      else if (res < 0)
      {
        if (ioErrCnt++ < RootEntry::Instance()->Settings().HidRwMaxErrors)
        {
          Message(ml::debug, "hid_read() failed (res = %d, err = %s)\n", res, strerror(errno));
          std::this_thread::sleep_for(std::chrono::milliseconds(RootEntry::Instance()->Settings().HidRwErrorDelayMs));
        }
        else
        {
          Message(ml::error, "hid_read() failed too often (res = %d, err = %s)\n", res, strerror(errno));
          throw std::runtime_error("hid_read() failed too often");
        }
      }

      Message(ml::warning, "Leave the hid_read cycle (res = %d, err = %s)\n", res, strerror(errno));

      std::this_thread::sleep_for(std::chrono::milliseconds(100));
    }
  }

  int ParseHwSettings(const Json::Value& jsonConfig)
  {
    try
    {
      HwSettings.vendorId = jsonConfig.get("vendorId", Json::Value()).asString();
      HwSettings.productId = jsonConfig.get("productId", Json::Value()).asString();
    }
    catch (std::exception& e)
    {
      Message(ml::error, "UsbHidDevice read config exception: %s\n", e.what());
      return 1;
    }

    Message(ml::info, "UsbHidDevice hardware settings: %s, %s\n", HwSettings.vendorId.c_str(),
            HwSettings.productId.c_str());
    return 0;
  }

  int SetHwSettings()
  {
    int vendorId = 0xFFFF;
    int productId = 0xFFFF;
    std::string DevicePath;

    try
    {
      size_t pos = 0;
      vendorId = stoi(HwSettings.vendorId, &pos, 16);
      pos = 0;
      productId = stoi(HwSettings.productId, &pos, 16);
    }
    catch (std::exception& e)
    {
      Message(ml::error, "Invalid parameters\n");
      return 1;
    }

    struct hid_device_info* p = hid_enumerate(vendorId, productId);
    while (p)
    {
      if (p->path)
        DevicePath = p->path;

      if (!DevicePath.empty())
        break;

      p = p->next;
    }

    HwSettings.devicePath = DevicePath;

    auto handle = hid_open_path(HwSettings.devicePath.c_str());
    if (!handle)
    {
      Message(ml::warning, "UsbHidDevice open path failed\n");
      return 1;
    }

    HidDevHandle = handle;

    Message(ml::info, "UsbHidDevice configuration is complete (DevicePath = %s)\n", HwSettings.devicePath.c_str());
    return 0;
  }

  void ResetHwSettings()
  {
    if (HidDevHandle)
    {
      hid_close(HidDevHandle);
      HidDevHandle = nullptr;
    }
  }

  void DefaultWrite(const char* data, size_t size)
  {
    if (!data || !size)
      return;

    if (!HidDevHandle)
      return;

    if (Message(ml::io, "<-: "))
    {
      for (int i = 0; i < size; i++)
      {
        Message(ml::io, mf::no_mark, "%02X ", (unsigned char)data[i]);
      }
      Message(ml::io, mf::no_mark, "\n");
    }

    unsigned char outputBuffer[InternalBufferSize + 1];

    std::lock_guard<std::mutex> lk(WriteMutex);

    for (int i = 0, ioErrCnt = 0; i < size;)
    {
      auto copySize = std::min(InternalBufferSize, size - i);

      outputBuffer[0] = 0;
      memcpy(&outputBuffer[1], &data[i], copySize);
      memset(&outputBuffer[1 + copySize], 0x00, sizeof outputBuffer - 1 - copySize);

      auto res = hid_write(HidDevHandle, outputBuffer, sizeof outputBuffer);

      if (res > 1)
      {
        i += (res - 1);
        ioErrCnt = 0;
      }
      else if (res < 0)
      {
        if (ioErrCnt++ < RootEntry::Instance()->Settings().HidRwMaxErrors)
        {
          Message(ml::debug, "hid_write() failed (res = %d, err = %s)\n", res, strerror(errno));
          std::this_thread::sleep_for(std::chrono::milliseconds(RootEntry::Instance()->Settings().HidRwErrorDelayMs));
        }
        else
        {
          Message(ml::error, "hid_write() failed too often (res = %d, err = %s)\n", res, strerror(errno));
          throw std::runtime_error("hid_write() failed too often");
        }
      }
      else
      {
        Message(ml::warning, "hid_write() bad input len (%d)\n", res);
        break;
      }
    }
  }

private:
  UsbHidDevice(UsbHidDevice&&) = delete;
  UsbHidDevice(const UsbHidDevice&) = delete;
  UsbHidDevice& operator=(UsbHidDevice&&) = delete;
  UsbHidDevice& operator=(const UsbHidDevice&) = delete;

private:
  std::thread BackgroundThread;
  bool BackgroundThreadRun = false;

  hid_device* HidDevHandle = nullptr;

  std::function<void(const char* data, size_t size)> ExternalParserCallback = nullptr;

  struct
  {
    std::string vendorId = "0xc251";
    std::string productId = "0x1303";
    std::string devicePath;
  } HwSettings;

  std::mutex WriteMutex;
};

//-------------------------------------------------------------------------------------------------
