/**
 * @file     mqtt_client.hpp
 * @brief
 * @details  Copyright (c) 2019-2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "advanced/entry_point.hpp"
#include "runtime/task_config.h"

#include <jsoncpp/json/json.h>
#include <mosquittopp.h>

#include <netinet/tcp.h>

#include <atomic>
#include <functional>
#include <string>

#include <cstdio>
#include <cstring>

//-------------------------------------------------------------------------------------------------
namespace Mqtt
{

#pragma GCC diagnostic ignored "-Wdeprecated-declarations"
//-------------------------------------------------------------------------------------------------
class Client : public mosqpp::mosquittopp
{
  struct LibInitCtr
  {
    std::atomic_int val{};
  };

public:
  Client(const std::string& id = "", bool localAsync = false, const std::string& host = "localhost", int port = 1883,
         int keepalive = 5, const std::string& bind = "")
    : mosquittopp(("Bio:Mqtt:" + id).c_str())
    , IsLocalAsyncMode(localAsync)
  {
    if (0 == EntryPoint<LibInitCtr>::Instance()->val.fetch_add(1))
    {
      mosqpp::lib_init();
    }

    if (IsLocalAsyncMode)
    {
      Thread.Run = 1;
      Thread.Desc = std::thread([this, host, port, keepalive, bind] {
        RootEntry::Instance()->SetThreadName("Bio:Mqtt:Conn");
        Message(ml::info, "Start connection thread for %s\n", host.c_str());
        while (Thread.Run)
        {
          if (MOSQ_ERR_SUCCESS == connect_async(host.c_str(), port, keepalive, bind.empty() ? nullptr : bind.c_str()))
          {
            if (MOSQ_ERR_SUCCESS == loop_start())
            {
              break;
            }
            else
            {
              Message(ml::warning, "loop_start() failed for %s\n", host.c_str());
            }
          }
          else
          {
            Message(ml::info, "connect_async() failed for %s\n", host.c_str());
          }
          std::this_thread::sleep_for(std::chrono::seconds(1));
        }
        Message(ml::info, "Stop connection thread for %s\n", host.c_str());
        Thread.Run = 0;
      });
    }
  }

  virtual ~Client()
  {
    if (Thread.Run = 0, Thread.Desc.joinable())
      Thread.Desc.join();

    if (IsLocalAsyncMode)
      loop_stop(true);

    if (1 == EntryPoint<LibInitCtr>::Instance()->val.fetch_sub(1))
      mosqpp::lib_cleanup();
  }

  Client& operator=(const Client&) = delete;
  Client(const Client&) = delete;
  Client& operator=(Client&&) = delete;
  Client(Client&&) = delete;

  void on_connect(int rc) override
  {
    RootEntry::Instance()->SetThreadName("Bio:Mqtt");
    Message(ml::debug, "mqtt on_connect\n");
    if (rc == 0)
    {
      SetSocketSettings();
      IsConnected = true;
      if (OnConnectCallback)
        OnConnectCallback();
    }
  }

  void on_disconnect(int rc) override
  {
    IsConnected = false;
  }

  void on_message(const struct mosquitto_message* message) override
  {
    try
    {
      Json::Value jsonValue;
      Json::Reader jsonReader;

      jsonReader.parse(reinterpret_cast<char*>(message->payload),
                       reinterpret_cast<char*>(message->payload) + message->payloadlen, jsonValue);

      Message(ml::trace, "mqtt on_message [topic = %s]\n", message->topic);

      if (OnMessageCallback)
        OnMessageCallback(message->topic, jsonValue);
    }
    catch (std::exception& e)
    {
      Message(ml::error, "[%s] error: %s\n", __func__, e.what());
    }
  }

  void on_subscribe(int mid, int qos_count, const int* granted_qos) override
  {
    Message(ml::debug, "mqtt on_subscribe\n");
  }

  void SetSocketSettings()
  {
    size_t ssoValue;

    ssoValue = 1;
    if (setsockopt(socket(), SOL_TCP, TCP_NODELAY, &ssoValue, sizeof(ssoValue)))
    {
      Message(ml::error, "ERROR: setsocketopt(), TCP_NODELAY %s\n", strerror(errno));
    }
  }

public:
  std::function<void(const std::string& topic, const Json::Value& message)> OnMessageCallback = nullptr;
  std::function<void()> OnConnectCallback = nullptr;

private:
  bool IsConnected = false;
  bool IsLocalAsyncMode = false;
  struct
  {
    std::thread Desc;
    int Run;
  } Thread = {};
};

//-------------------------------------------------------------------------------------------------
} // namespace Mqtt

//-------------------------------------------------------------------------------------------------
