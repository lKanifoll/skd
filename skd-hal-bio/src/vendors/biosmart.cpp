/**
 * @file     biosmart.cpp
 * @brief
 * @details  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "biosmart.hpp"

#include "mqtt_client.hpp"
#include "redis_client.hpp"
#include "runtime/task_config.h"

#include <list>

#include <cstring>
#include <ctime>

namespace Biosmart
{

void Terminal::BackgroundProcess()
{
  std::list<std::pair<std::string, Json::Value>> inputMessages;
  std::mutex inputMessagesMutex;

  Redis::Client rcli("127.0.0.1" /*"172.16.28.139"*/);

  Mqtt::Client mqtt{"Biosmart:" + Uuid, true};
  std::string ConfigSetTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/set";
  std::string ConfigReplyTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/reply";

  auto MqttSubscribes = [&]() {
    mqtt.subscribe(nullptr, ConfigSetTopic.c_str());
    ;
  };

  auto MqttOnMessageCallback = [&](const std::string& topic, const Json::Value& message) {
    Message(ml::trace, ">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
    if (topic == ConfigSetTopic)
    {
      try
      {
        std::string type = message["type"].asString();
        if (type == "GET BIOMETRY CONVOLUTION")
        {
          if (message["biometry_uuid"].asString() == Uuid)
          {
            std::lock_guard<std::mutex> lk(inputMessagesMutex);
            inputMessages.push_back({topic, message});
          }
        }
      }
      catch (std::exception& e)
      {
        Message(ml::error, "Error: %s\n", e.what());
      }
    }
  };

  mqtt.OnMessageCallback = std::bind(MqttOnMessageCallback, std::placeholders::_1, std::placeholders::_2);
  mqtt.OnConnectCallback = MqttSubscribes;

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

      /*auto card = hdev.ScanCard();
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
        Message(ml::error, "Failed to add user %d (err = %d)\n", user1.uid, res);*/

      // hdev.OpenRelay();
      // std::this_thread::sleep_for(std::chrono::seconds(1));
      // hdev.CloseRelay();

      if (0)
      {
        hdev.Init();

        auto gtcStart = Bio::GetTickCountMs();

        std::list<Biosmart::HDevice::UserData> biosmartUsers;
        rcli.SELECT(0);

        rcli.LRANGE("staff_all", 0, -1, [&](const std::string& userUuid) {
          Biosmart::HDevice::UserData biosmartUser;
          std::string staffName;
          std::string staffSurname;

          rcli.HGETALL("staff:" + userUuid, [&](const std::string& key, const std::string& val) {
            if (key == "name")
              staffName = val;
            if (key == "surname")
              staffSurname = val;
            return staffName.size() && staffSurname.size();
          });

          if (staffName.empty() || staffSurname.empty())
            return false;

          Message(ml::debug, "name %s, surname %s\n", staffName.c_str(), staffSurname.c_str());

          biosmartUser.name(staffName);
          biosmartUser.surname(staffSurname);
          std::list<std::string> cardCodes;

          rcli.HGETALL("token:" + userUuid, [&](const std::string& key, const std::string& val) {
            if ("card:" == key.substr(0, 5))
              cardCodes.emplace_back(val);
            return false;
          });

          if (cardCodes.empty())
            return false;

          auto CardCodeToBiosmartFormat = [](const std::string& code) -> uint32_t {
            try
            {
              unsigned long long ui64code = std::stoull(code);
              if (ui64code > 0xFFFFFFFF)
                throw std::runtime_error("Invalid card code");
              return ui64code;
            }
            catch (std::exception&)
            {
            }
            return 0;
          };

          for (const auto& code : cardCodes)
          {
            uint32_t biosmartCardCode = CardCodeToBiosmartFormat(code);
            if (0 == biosmartCardCode)
            {
              Message(ml::error, "Invalid card code %s\n", code.c_str());
              continue;
            }

            biosmartUser.uid = biosmartCardCode;
            biosmartUser.card = biosmartCardCode;
            biosmartUsers.emplace_back(biosmartUser);
          }

          return false;
        });

        auto gtcStart2 = Bio::GetTickCountMs();

        for (const auto& user : biosmartUsers)
        {
          res = hdev.AddUser(user);
        }

        auto gtcStop = Bio::GetTickCountMs();
        Message(ml::info, "User count %d, time1 = %d sec, time2 = %d sec\n", biosmartUsers.size(), gtcStart2 - gtcStart,
                gtcStop - gtcStart2);
      }

      Message(ml::info, "Configuration is complete [%s]\n", Uuid.c_str());

      /*std::this_thread::sleep_for(std::chrono::seconds(30));

      res = hdev.RemoveUser(999);
      if (res)
        Message(ml::error, "Failed to remove user %d\n", 999);
      else
        Message(ml::debug, "User %d removed\n", 999);*/

      while (BackgroundThreadRun)
      {
        std::this_thread::sleep_for(std::chrono::milliseconds(100));

        try
        {
          if (inputMessages.size())
          {
            decltype(inputMessages)::value_type msg;
            {
              std::lock_guard<std::mutex> lk(inputMessagesMutex);
              msg = inputMessages.front();
              inputMessages.pop_front();
            }
            const auto& topic = msg.first;
            const auto& message = msg.second;
            if (message["type"].asString() == "GET BIOMETRY CONVOLUTION")
            {
              Message(ml::debug, "GET BIOMETRY CONVOLUTION\n");

              auto sendReply = [&](const std::string& status, const std::string& data = "") {
                Json::Value newEvent;
                newEvent["type"] = message["type"];
                newEvent["req_id"] = message["req_id"];
                newEvent["user_uuid"] = message["user_uuid"];
                newEvent["biometry_uuid"] = message["biometry_uuid"];
                newEvent["biometryState"] = status;

                if (data.size())
                  newEvent["data"] = data;

                const std::string NewMqttEvent = newEvent.toStyledString();
                Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
                mqtt.publish(nullptr, ConfigReplyTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
              };

              sendReply("allow");

              auto bio = hdev.ScanBiometric();

              if (bio.empty())
              {
                sendReply("ERROR");
                Message(ml::info, "Biometric templates does not scanned (%s, %d, %d)\n", bio.empty() ? "empty" : "full",
                        bio.FingerId, bio.Quality);
              }
              else
              {
                Message(ml::info, "Scanned biometric templates (%s, %d, %d)\n", bio.empty() ? "empty" : "full",
                        bio.FingerId, bio.Quality);

                std::string userUuid = message["user_uuid"].asString();
                std::string model = DeviceTypeStr();
                std::string configuration;

                rcli.SELECT(0);
                rcli.HGETALL("token:bio:" + userUuid, [&](const std::string& key, const std::string& val) {
                  if (key == model)
                    configuration = val;
                  return false;
                });

                Json::Value jsonConfiguration;
                if (configuration.size())
                {
                  Json::Reader().parse(configuration, jsonConfiguration);
                }
                else
                {
                  jsonConfiguration = Json::Value(Json::arrayValue);
                }

                Json::Value elem;
                elem["data"] = bio.to_base64();
                elem["model"] = DeviceTypeStr();
                elem["finger_id"] = bio.FingerId;

                jsonConfiguration.append(elem);

                sendReply("gotConvolution", Json::FastWriter().write(jsonConfiguration));
              }
            }
          }
        }
        catch (std::exception& e)
        {
          Message(ml::error, "Biosmart command cycle exception: %s\n", e.what());
        }
      }
    }
    catch (std::exception& e)
    {
      Message(ml::error, "Biosmart thread exception: %s\n", e.what());
      std::this_thread::sleep_for(std::chrono::seconds(5));
    }
  }
}

//-------------------------------------------------------------------------------------------------
} // namespace Biosmart

//-------------------------------------------------------------------------------------------------
