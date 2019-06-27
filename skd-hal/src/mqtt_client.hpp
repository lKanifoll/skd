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
#include "runtime/task_config.h"

#include <jsoncpp/json/json.h>
#include <mosquittopp.h>

#include <functional>
#include <string>

#include <cstdio>

//-------------------------------------------------------------------------------------------------
#pragma GCC diagnostic ignored "-Wdeprecated-declarations"

//-------------------------------------------------------------------------------------------------
class MqttClient : public mosqpp::mosquittopp
{
public:
  MqttClient(const std::string& id = "", bool localAsync = false)
    : mosquittopp(id.c_str())
    , IsLocalAsyncMode(localAsync)
  {
    mosqpp::lib_init();
    if (IsLocalAsyncMode)
    {
      connect_async("127.0.0.1");
      loop_start();
    }
  }

  virtual ~MqttClient()
  {
    if (IsLocalAsyncMode)
    {
      loop_stop(true);
    }
    // mosqpp::lib_cleanup();
  }

  void on_connect(int rc) override
  {
    RootEntry::Instance()->SetThreadName("Hal:Mqtt");
    Message(ml::debug, "mqtt on_connect\n");
    if (rc == 0)
    {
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

      Message(ml::debug, "mqtt on_message [topic = %s]\n", message->topic);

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

public:
  std::function<void(const std::string& topic, const Json::Value& message)> OnMessageCallback = nullptr;
  std::function<void()> OnConnectCallback = nullptr;

private:
  bool IsConnected = false;
  bool IsLocalAsyncMode = false;
};

//-------------------------------------------------------------------------------------------------
