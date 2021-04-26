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

#include <list>

#include <cstring>
#include <ctime>

namespace Biosmart
{

DSDKTypes Terminal::DeviceType()
{
  throw std::runtime_error("pure virtual function DeviceType() called");
}

std::string Terminal::DeviceTypeStr()
{
  throw std::runtime_error("pure virtual function DeviceTypeStr() called");
}

void Terminal::BackgroundProcess()
{
  /* This function is called in a thread from the class constructor.
  Also, it uses virtual functions. Call a little delay to prevent pure virtual function calls*/
  std::this_thread::sleep_for(std::chrono::milliseconds(100));

  std::list<std::pair<std::string, Json::Value>> inputMessages;
  std::mutex inputMessagesMutex;

  Handle handle;

  Redis::Client rcli;

  Mqtt::Client mqtt{"Biosmart:" + Uuid, true};
  std::string ConfigSetTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/set";
  std::string ConfigReplyTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/config/reply";
  std::string BioUpdateCommandsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/biometry_update/commands";
  std::string BioUpdateEventsTopic = "/" + RootEntry::Instance()->Settings().MachineId + "/biometry_update/events";

  struct
  {
    std::string Status = "STOPPED";
    int Progress = 0;
    std::string Stage;
    std::string ErrorStatus;
  } initTerminalStatus, lastPubTerminalStatus;

  auto pubTerminalStatus = [&](bool force = false) -> void {
    while (!force)
    {
      if (lastPubTerminalStatus.Status != initTerminalStatus.Status)
        break;
      if (lastPubTerminalStatus.Stage == initTerminalStatus.Stage)
        break;
      if (lastPubTerminalStatus.Progress == initTerminalStatus.Progress)
        break;
      return;
    }

    Json::Value newEvent;
    newEvent["type"] = "STATUS";
    newEvent["device_uuid"] = Uuid;
    newEvent["status"] = initTerminalStatus.Status;
    newEvent["progress"] = initTerminalStatus.Progress;
    newEvent["stage"] = initTerminalStatus.Stage;

    if (!initTerminalStatus.ErrorStatus.empty())
      newEvent["error_status"] = initTerminalStatus.ErrorStatus;

    const std::string NewMqttEvent = newEvent.toStyledString();
    if (NewMqttEvent.size())
    {
      Message(ml::debug, "Send event: %s\n", NewMqttEvent.c_str());
      mqtt.publish(nullptr, BioUpdateEventsTopic.c_str(), NewMqttEvent.size(), NewMqttEvent.c_str(), 1 /*QoS*/);
    }

    lastPubTerminalStatus = initTerminalStatus;
  };

  auto MqttSubscribes = [&]() {
    mqtt.subscribe(nullptr, ConfigSetTopic.c_str());
    mqtt.subscribe(nullptr, BioUpdateCommandsTopic.c_str());
    ;
  };

  auto MqttOnMessageCallback = [&](const std::string& topic, const Json::Value& message) {
    Message(ml::trace, ">> %s: %s\n", topic.c_str(), message.toStyledString().c_str());
    try
    {
      if (topic == ConfigSetTopic)
      {
        std::string type = message["type"].asString();
        if ((type == "GET BIOMETRY CONVOLUTION") || (type == "INIT BIOMETRY TERMINAL (USERS & CARDS)") ||
            (type == "INIT BIOMETRY TERMINAL"))
        {
          if (message["biometry_uuid"].asString() == Uuid)
          {
            std::lock_guard<std::mutex> lk(inputMessagesMutex);
            inputMessages.push_back({topic, message});
          }
        }
      }
      else if (topic == BioUpdateCommandsTopic)
      {
        std::string type = message["type"].asString();
        if (type == "STATUS")
        {
          Message(ml::info, "Get STATUS command from BioUpdateCommandsTopic\n");
          pubTerminalStatus(true);
        }
        else if (type == "START")
        {
          Message(ml::info, "Get START command from BioUpdateCommandsTopic\n");
          auto& devices = message["devices"];
          if (0 == devices.size())
          {
            std::lock_guard<std::mutex> lk(inputMessagesMutex);
            inputMessages.push_back({topic, message});
          }
          else
          {
            for (int i = 0; i < devices.size(); i++)
            {
              if (Uuid == devices[i].asString())
              {
                std::lock_guard<std::mutex> lk(inputMessagesMutex);
                inputMessages.push_back({topic, message});
              }
            }
          }
        }
      }
    }
    catch (std::exception& e)
    {
      Message(ml::error, "[%s]Error: %s\n", Uuid.c_str(), e.what());
    }
  };

  mqtt.OnMessageCallback = std::bind(MqttOnMessageCallback, std::placeholders::_1, std::placeholders::_2);
  mqtt.OnConnectCallback = MqttSubscribes;

  while (BackgroundThreadRun)
  {
    std::this_thread::sleep_for(std::chrono::seconds(1));

    {
      std::lock_guard<std::mutex> lk(inputMessagesMutex);
      inputMessages.clear();
    }

    try
    {
      int res;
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

      /*if (hdev.Reset()) {
        Message(ml::error, "RESET failed\n");
        std::this_thread::sleep_for(std::chrono::seconds(10));
      }*/

      auto sysparams = hdev.GetSystemParamaters();
      /*if (!sysparams.empty())
      {
        for (const auto& x : sysparams)
        {
          Message(ml::debug, "sys param: %d %d\n", x.first, x.second);
        }
      }*/

      // hdev.SetSystemParamaters({{PROXE_SYS_KEY_IDENT_MODE, 0}});

      Message(ml::info, "Configuration is complete [%s]\n", Uuid.c_str());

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
                Message(ml::info, "Biometric templates were not scanned (%s, %d, %d)\n", bio.empty() ? "empty" : "full",
                        bio.FingerId, bio.Quality);
              }
              else if (bio.Quality < 85)
              {
                sendReply("ERROR");
                Message(ml::info, "Biometric template quality too low (%d)\n", bio.Quality);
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

                Json::Value jsonConfiguration = Json::Value(Json::arrayValue);
                Json::Value jsonConfigurationNew = Json::Value(Json::arrayValue);

                if (configuration.size())
                {
                  Json::Reader().parse(configuration, jsonConfiguration);
                }

                Json::Value elem;
                elem["data"] = bio.to_base64();
                elem["model"] = DeviceTypeStr();
                elem["finger_id"] = bio.FingerId;
                jsonConfigurationNew.append(elem);

                size_t bioTemplatesCnt = 1;
                const size_t maxBioTemplates = 10;
                for (const auto& x : jsonConfiguration)
                {
                  jsonConfigurationNew.append(x);
                  if (++bioTemplatesCnt >= maxBioTemplates)
                    break;
                }

                sendReply("gotConvolution", Json::FastWriter().write(jsonConfigurationNew));
              }
            }
            else if (message["type"].asString() == "INIT BIOMETRY TERMINAL (USERS & CARDS)")
            {
              Message(ml::debug, "INIT BIOMETRY TERMINAL (USERS & CARDS)\n");

              rcli.SELECT(0);
              const size_t numberOfUsers = rcli.LLEN("staff_all");
              size_t numberOfProcessedUsers = 0;
              size_t numberOfSelectedUsers = 0;
              size_t numberOfAddedUsers = 0;

              auto progressIndicator = [&]() {
                float progress = 0;
                if (numberOfUsers > numberOfProcessedUsers)
                {
                  progress += 50 * (1.0 - ((float)numberOfUsers - numberOfProcessedUsers) / numberOfUsers);
                }
                else
                {
                  progress += 50;
                  if (numberOfSelectedUsers > numberOfAddedUsers)
                  {
                    progress +=
                        50 * (1.0 - ((float)numberOfSelectedUsers - numberOfAddedUsers) / numberOfSelectedUsers);
                  }
                  else
                  {
                    progress += 50;
                  }
                }
                return static_cast<size_t>(progress + 0.5);
              };

              initTerminalStatus.Progress = 0;
              initTerminalStatus.Status = "STARTED";
              initTerminalStatus.ErrorStatus = "";
              pubTerminalStatus();

              std::list<Biosmart::HDevice::UserData> biosmartUsers;
              std::mutex biosmartUsersMutex;

              // Asynchronously making the user list
              bool makeUserListInProgress = true;
              std::thread makeUserList([&] {
                rcli.LRANGE("staff_all", 0, -1, [&](const std::string& userUuid) {
                  if (!BackgroundThreadRun)
                    return true;

                  numberOfProcessedUsers++;
                  initTerminalStatus.Progress = progressIndicator();
                  pubTerminalStatus();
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

                  Message(ml::info, "[%03u%%] User %s %s is founded\n", progressIndicator(), staffName.c_str(),
                          staffSurname.c_str());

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
                    catch (std::exception& e)
                    {
                      Message(ml::error, "Error: %s\n", e.what());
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

                    Message(ml::info, "[%03u%%] User %s %s is selected\n", progressIndicator(),
                            DSDK_USER_DATA(biosmartUser).name, DSDK_USER_DATA(biosmartUser).surname);
                    numberOfSelectedUsers++;
                  }

                  return false;
                });
                makeUserListInProgress = false;
              });

              bool init = false;
              while (makeUserListInProgress || !biosmartUsers.empty())
              {
                if (!BackgroundThreadRun)
                  break;

                if (!biosmartUsers.empty())
                {
                  if (!init)
                  {
                    hdev.Init();
                    init = true;
                  }

                  std::lock_guard<std::mutex> lk(biosmartUsersMutex);
                  const auto& user = biosmartUsers.front();

                  if (0 != hdev.AddUser(user))
                  {
                    Message(ml::warning, "User %s %s was not added\n", DSDK_USER_DATA(user).name,
                            DSDK_USER_DATA(user).surname);
                  }
                  else
                  {
                    Message(ml::info, "[%03u%%] User %s %s is added\n", progressIndicator(), DSDK_USER_DATA(user).name,
                            DSDK_USER_DATA(user).surname);
                  }

                  biosmartUsers.pop_front();
                  numberOfAddedUsers++;
                  initTerminalStatus.Progress = progressIndicator();
                  pubTerminalStatus();
                }
                else
                {
                  std::this_thread::sleep_for(std::chrono::milliseconds(100));
                }
              }

              if (!init)
              {
                hdev.Init();
              }

              makeUserList.join();

              initTerminalStatus.Progress = 100;
              initTerminalStatus.Status = "STOPPED";
              initTerminalStatus.ErrorStatus = "";
              pubTerminalStatus();

              Message(ml::info, "Reconfiguration is complete [%s]\n", Uuid.c_str());
            }
            else if ((message["type"].asString() == "INIT BIOMETRY TERMINAL") ||
                     (topic == BioUpdateCommandsTopic && message["type"].asString() == "START"))
            {
              Message(ml::debug, "INIT BIOMETRY TERMINAL\n");

              rcli.SELECT(0);
              const size_t numberOfUsers = rcli.LLEN("staff_all");
              size_t numberOfProcessedUsers = 0;
              size_t numberOfSelectedUsers = 0;
              size_t numberOfAddedUsers = 0;

              auto progressIndicator = [&]() {
                float progress = 0;
                if (numberOfUsers > numberOfProcessedUsers)
                {
                  progress += 50 * (1.0 - ((float)numberOfUsers - numberOfProcessedUsers) / numberOfUsers);
                }
                else
                {
                  progress += 50;
                  if (numberOfSelectedUsers > numberOfAddedUsers)
                  {
                    progress +=
                        50 * (1.0 - ((float)numberOfSelectedUsers - numberOfAddedUsers) / numberOfSelectedUsers);
                  }
                  else
                  {
                    progress += 50;
                  }
                }
                return static_cast<size_t>(progress + 0.5);
              };

              initTerminalStatus.Progress = 0;
              initTerminalStatus.Status = "STARTED";
              initTerminalStatus.ErrorStatus = "";
              pubTerminalStatus();

              std::list<std::pair<Biosmart::HDevice::UserData, std::list<Biosmart::HDevice::UserTemplate>>>
                  biosmartUsers;
              std::mutex biosmartUsersMutex;

              // Asynchronously making the user list
              bool makeUserListInProgress = true;
              std::thread makeUserList([&] {
                rcli.LRANGE("staff_all", 0, -1, [&](const std::string& userUuid) {
                  if (!BackgroundThreadRun)
                    return true;

                  try
                  {
                    numberOfProcessedUsers++;
                    initTerminalStatus.Progress = progressIndicator();
                    pubTerminalStatus();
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

                    Message(ml::debug, "[%03u%%] User %s %s is founded\n", progressIndicator(), staffName.c_str(),
                            staffSurname.c_str());

                    biosmartUser.name(staffName);
                    biosmartUser.surname(staffSurname);
                    std::string cardCode;
                    std::string configuration;

                    rcli.HGETALL("token:bio:" + userUuid, [&](const std::string& key, const std::string& val) {
                      if (key == "card_code")
                        cardCode = val;
                      if (key == DeviceTypeStr())
                        configuration = val;
                      return false;
                    });

                    if (cardCode.empty() || configuration.empty())
                      return false;

                    std::list<Biosmart::HDevice::UserTemplate> biometrics;

                    {
                      Json::Value jsonConfiguration = Json::Value(Json::arrayValue);
                      Json::Reader().parse(configuration, jsonConfiguration);

                      for (const auto& x : jsonConfiguration)
                      {
                        const auto& data = x["data"].asString();
                        const auto& finger_id = x["finger_id"].asInt();
                        Biosmart::HDevice::UserTemplate userTemplate(data, data.size(), finger_id, true);
                        biometrics.push_back(userTemplate);
                      }
                    }

                    if (biometrics.empty())
                      return false;

                    auto CardCodeToBiosmartFormat = [](const std::string& code) -> uint32_t {
                      try
                      {
                        unsigned long long ui64code = std::stoull(code);
                        if (ui64code > 0xFFFFFFFF)
                          throw std::runtime_error("Invalid card code");
                        return ui64code;
                      }
                      catch (std::exception& e)
                      {
                        Message(ml::error, "Error: %s\n", e.what());
                      }
                      return 0;
                    };

                    {
                      uint32_t biosmartCardCode = CardCodeToBiosmartFormat(cardCode);
                      if (0 == biosmartCardCode)
                      {
                        Message(ml::error, "Invalid card code %s\n", cardCode.c_str());
                        return false;
                      }

                      biosmartUser.uid = biosmartCardCode;
                      biosmartUser.card = biosmartCardCode;
                      biosmartUsers.emplace_back(biosmartUser, biometrics);

                      Message(ml::debug, "[%03u%%] User %s %s is selected\n", progressIndicator(),
                              DSDK_USER_DATA(biosmartUser).name, DSDK_USER_DATA(biosmartUser).surname);
                      numberOfSelectedUsers++;
                    }
                  }
                  catch (std::exception& e)
                  {
                    Message(ml::error, "[%s]Error: %s\n", Uuid.c_str(), e.what());
                  }

                  return false;
                });
                makeUserListInProgress = false;
              });

              bool init = false;
              while (makeUserListInProgress || !biosmartUsers.empty())
              {
                if (!BackgroundThreadRun)
                  break;

                if (!biosmartUsers.empty())
                {
                  if (!init)
                  {
                    hdev.Init();
                    init = true;
                  }

                  std::lock_guard<std::mutex> lk(biosmartUsersMutex);
                  const auto& user = biosmartUsers.front().first;
                  const auto& biometrics = biosmartUsers.front().second;

                  if (0 != hdev.AddUser(user, biometrics))
                  {
                    Message(ml::warning, "User %s %s was not added\n", DSDK_USER_DATA(user).name,
                            DSDK_USER_DATA(user).surname);
                  }
                  else
                  {
                    Message(ml::info, "[%03u%%] User %s %s (%zu/%zu) is added\n", progressIndicator(),
                            DSDK_USER_DATA(user).name, DSDK_USER_DATA(user).surname, DSDK_USER_DATA(user).uid,
                            DSDK_USER_DATA(user).card);
                  }

                  biosmartUsers.pop_front();
                  numberOfAddedUsers++;
                  initTerminalStatus.Progress = progressIndicator();
                  pubTerminalStatus();
                }
                else
                {
                  std::this_thread::sleep_for(std::chrono::milliseconds(100));
                }
              }

              if (!init)
              {
                hdev.Init();
              }

              makeUserList.join();

              initTerminalStatus.Progress = 100;
              initTerminalStatus.Status = "STOPPED";
              initTerminalStatus.ErrorStatus = "";
              pubTerminalStatus();

              Message(ml::info, "Reconfiguration is complete [%s]\n", Uuid.c_str());
            }
          }
        }
        catch (std::exception& e)
        {
          Message(ml::error, "Biosmart command cycle exception: %s\n", e.what());

          if (initTerminalStatus.Status == "STARTED")
          {
            initTerminalStatus.Status = "STOPPED";
            initTerminalStatus.ErrorStatus = e.what();
            pubTerminalStatus();
          }
        }
      }
    }
    catch (std::exception& e)
    {
      Message(ml::error, "[%s]Biosmart thread exception: %s\n", Uuid.c_str(), e.what());
      std::this_thread::sleep_for(std::chrono::seconds(5));
    }
  }
}

//-------------------------------------------------------------------------------------------------
} // namespace Biosmart

//-------------------------------------------------------------------------------------------------
