/**
 * @file     mqtt_client.hpp
 * @brief
 * @details  Copyright (c) 2019 RVI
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
         int keepalive = 5)
    : mosquittopp(("Hal:Mqtt:" + id).c_str())
    , IsLocalAsyncMode(localAsync)
  {
    if (0 == EntryPoint<LibInitCtr>::Instance()->val.fetch_add(1))
    {
      mosqpp::lib_init();
    }

    if (IsLocalAsyncMode)
    {
      connect_async(host.c_str(), port, keepalive);
      loop_start();
    }
  }

  virtual ~Client()
  {
    if (IsLocalAsyncMode)
    {
      loop_stop(true);
    }

    if (1 == EntryPoint<LibInitCtr>::Instance()->val.fetch_sub(1))
    {
      mosqpp::lib_cleanup();
    }
  }

  void on_connect(int rc) override
  {
    RootEntry::Instance()->SetThreadName("Hal:Mqtt");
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
};

//-------------------------------------------------------------------------------------------------
} // namespace Mqtt

//-------------------------------------------------------------------------------------------------
