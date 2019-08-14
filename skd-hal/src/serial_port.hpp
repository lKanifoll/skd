/**
 * @file     serial_port.hpp
 * @brief    SerialPort i/o module
 * @details  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include <boost/asio.hpp>
#include <boost/bind.hpp>
#include <jsoncpp/json/json.h>

#include <array>
#include <atomic>
#include <functional>
#include <list>
#include <map>
#include <mutex>
#include <thread>
#include <vector>

//-------------------------------------------------------------------------------------------------
template <size_t InternalBufferSize = 1024> class SerialPort
{
public:
  SerialPort()
    : BoostIoContext()
    , BoostSerialPort(BoostIoContext)
  {
    ;
  }

  virtual ~SerialPort()
  {
    Stop();
  }

  int Start(const Json::Value& jsonConfig)
  {
    if (0 != ParseHwSettings(jsonConfig))
      return 1;

    if (0 != SetHwSettings())
      return 1;

    StartAsyncRead();
    BackgroundThread = std::thread(boost::bind(&boost::asio::io_service::run, &BoostIoContext));
    RootEntry::Instance()->SetThreadName(BackgroundThread, "Hal:Serial:Io");
    return 0;
  }

  void Stop()
  {
    if (BackgroundThread.joinable())
    {
      BoostIoContext.stop();
      BackgroundThread.join();
    }
  }

  void BindExternalParser(const std::function<void(const char* data, size_t size)>& callback)
  {
    ExternalParserCallback = callback;
  }

  void WriteData(const char* data, size_t size)
  {
    return BufferedWrite(data, size);
  }

private:
  int ParseHwSettings(const Json::Value& jsonConfig)
  {
    try
    {
      HwSettings.device = jsonConfig.get("device", Json::Value()).asString();
      HwSettings.baudrate = jsonConfig.get("baudrate", Json::Value()).asString();
      HwSettings.byteWidth = jsonConfig.get("byteWidth", Json::Value()).asString();
      HwSettings.parity = jsonConfig.get("parity", Json::Value()).asString();
      HwSettings.stopbits = jsonConfig.get("stopbits", Json::Value()).asString();
      HwSettings.flowControl = jsonConfig.get("flowControl", Json::Value()).asString();
    }
    catch (std::exception& e)
    {
      Message(ml::error, "SerialPort read config exception: %s\n", e.what());
      return 1;
    }

    Message(ml::debug, "SerialPort hardware settings: %s, %s, %s, %s, %s, %s\n", HwSettings.device.c_str(),
            HwSettings.baudrate.c_str(), HwSettings.byteWidth.c_str(), HwSettings.parity.c_str(),
            HwSettings.stopbits.c_str(), HwSettings.flowControl.c_str());
    return 0;
  }

  int SetHwSettings()
  {
    try
    {
      BoostSerialPort.open(HwSettings.device);

      BoostSerialPort.set_option(boost::asio::serial_port_base::baud_rate(std::stoi(HwSettings.baudrate)));

      std::map<std::string, boost::asio::serial_port_base::parity::type> ToParity = {
          {"none", boost::asio::serial_port_base::parity::none},
          {"odd", boost::asio::serial_port_base::parity::odd},
          {"even", boost::asio::serial_port_base::parity::even}};
      BoostSerialPort.set_option(boost::asio::serial_port_base::parity(ToParity.at(HwSettings.parity)));

      BoostSerialPort.set_option(boost::asio::serial_port_base::character_size(std::stoi(HwSettings.byteWidth)));

      std::map<std::string, boost::asio::serial_port_base::flow_control::type> ToFlowControl = {
          {"none", boost::asio::serial_port_base::flow_control::none},
          {"software", boost::asio::serial_port_base::flow_control::software},
          {"hardware", boost::asio::serial_port_base::flow_control::hardware}};
      BoostSerialPort.set_option(boost::asio::serial_port_base::flow_control(ToFlowControl.at(HwSettings.flowControl)));

      std::map<std::string, boost::asio::serial_port_base::stop_bits::type> ToStopBits = {
          {"1", boost::asio::serial_port_base::stop_bits::one},
          {"1.5", boost::asio::serial_port_base::stop_bits::onepointfive},
          {"2", boost::asio::serial_port_base::stop_bits::two}};
      BoostSerialPort.set_option(boost::asio::serial_port_base::stop_bits(ToStopBits.at(HwSettings.stopbits)));
    }
    catch (std::exception& e)
    {
      Message(ml::error, "SerialPort set config exception: %s\n", e.what());
      return 1;
    }

    Message(ml::debug, "SerialPort configuration is complete\n");
    return 0;
  }

  void StartAsyncRead()
  {
    if (false == IsReadProcess.exchange(true))
    { // atomic-lock another read operations
      BoostSerialPort.async_read_some(boost::asio::buffer(InputArray.data(), InputArray.size()),
                                      boost::bind(&SerialPort::ReadCompleteHandle, this,
                                                  boost::asio::placeholders::bytes_transferred,
                                                  boost::asio::placeholders::error));
    }
  }

  void StartAsyncWrite()
  {
    if (false == IsWriteProcess.exchange(true))
    { // atomic-lock another write operations
      BoostSerialPort.async_write_some(
          boost::asio::buffer(OutputList.front()),
          boost::bind(&SerialPort::WriteCompleteHandle, this, boost::asio::placeholders::error));
    }
  }

  void ReadCompleteHandle(size_t read_bytes, const boost::system::error_code& ec)
  {
    IsReadProcess.store(false); // atomic-unlock another read operations

    if (ec)
    {
      Message(ml::error, "[%s] Error %s\n", __PRETTY_FUNCTION__, ec.message().c_str());
    }
    else
    {
      Message(ml::trace, "[%s] Read %zu bytes\n", __PRETTY_FUNCTION__, read_bytes);
      if (ExternalParserCallback)
      {
        try
        {
          if (Message(ml::trace, "->: "))
          {
            for (int i = 0; i < read_bytes; i++)
            {
              Message(ml::trace, mf::no_mark, "%02X ", (unsigned char)InputArray.data()[i]);
            }
            Message(ml::trace, mf::no_mark, "\n");
          }
          ExternalParserCallback(InputArray.data(), read_bytes);
        }
        catch (std::exception& e)
        {
          Message(ml::error, "[%s] Parse data exception: %s\n", __PRETTY_FUNCTION__, e.what());
        }
      }
      StartAsyncRead();
    }
  }

  void WriteCompleteHandle(const boost::system::error_code& ec)
  {
    IsWriteProcess.store(false); // atomic-unlock another write operations

    if (ec)
    {
      Message(ml::error, "[%s] Error %s\n", __PRETTY_FUNCTION__, ec.message().c_str());
    }
    else
    {
      std::lock_guard<std::mutex> lock(OutputList_mutex);
      OutputList.pop_front();
      if (!OutputList.empty())
      {
        StartAsyncWrite();
      }
    }
  }

  void BufferedWrite(const char* data, size_t size)
  {
    if (!data || !size)
      return;

    if (Message(ml::trace, "<-: "))
    {
      for (int i = 0; i < size; i++)
      {
        Message(ml::trace, mf::no_mark, "%02X ", (unsigned char)data[i]);
      }
      Message(ml::trace, mf::no_mark, "\n");
    }

    std::lock_guard<std::mutex> lock(OutputList_mutex);
    OutputList.emplace_back(std::vector<char>(data, data + size));
    StartAsyncWrite();
  }

private:
  SerialPort(SerialPort&&) = delete;
  SerialPort(const SerialPort&) = delete;
  SerialPort& operator=(SerialPort&&) = delete;
  SerialPort& operator=(const SerialPort&) = delete;

private:
  boost::asio::io_service BoostIoContext;
  boost::asio::serial_port BoostSerialPort;

  std::thread BackgroundThread;

  std::atomic<bool> IsWriteProcess{false};
  std::atomic<bool> IsReadProcess{false};

  std::array<char, InternalBufferSize> InputArray;

  std::list<std::vector<char>> OutputList;
  std::mutex OutputList_mutex;

  std::function<void(const char* data, size_t size)> ExternalParserCallback = nullptr;

  struct
  {
    std::string device = "";
    std::string baudrate = "9600";
    std::string byteWidth = "8";
    std::string parity = "none";
    std::string stopbits = "1";
    std::string flowControl = "none";
  } HwSettings;
};

//-------------------------------------------------------------------------------------------------
