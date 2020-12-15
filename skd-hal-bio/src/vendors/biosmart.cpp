/**
 * @file     biosmart.cpp
 * @brief
 * @details  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "biosmart.hpp"

#include "redis_client.hpp"
#include "runtime/task_config.h"

#include <cstring>
#include <ctime>

namespace Biosmart
{

void Terminal::BackgroundProcess()
{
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

      if (1)
      {
        auto gtcStart = Bio::GetTickCountMs();

        std::list<Biosmart::HDevice::UserData> biosmartUsers;
        Redis::Client rcli("172.16.28.139");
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

          Message(ml::error, "name %s, surname %s\n", staffName.c_str(), staffSurname.c_str());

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

      if (0)
      {
        int usersCnt = 0;
        auto gtcStart = Bio::GetTickCountMs();

        Redis::Client rcli("172.16.28.139");
        rcli.SELECT(0);

        rcli.LRANGE("cards_all", 0, -1, [&](const std::string& cardUuid) {
          std::string userUuid;
          std::string cardCode;
          rcli.HGETALL("card:" + cardUuid, [&](const std::string& key, const std::string& val) {
            if (key == "code")
              cardCode = val;
            if (key == "user_uuid")
              userUuid = val;
            return cardCode.size() && userUuid.size();
          });

          std::string staffName;
          std::string staffSurname;

          if (cardCode.size() && userUuid.size())
          {
            rcli.HGETALL("staff:" + userUuid, [&](const std::string& key, const std::string& val) {
              if (key == "name")
                staffName = val;
              if (key == "surname")
                staffSurname = val;
              return staffName.size() && staffSurname.size();
            });
          }

          if (cardCode.size() && staffName.size() && staffSurname.size())
          {
            unsigned long long ui64code = std::stoull(cardCode);
            if (ui64code == 0 || ui64code > 0xFFFFFFFF)
            {
              Message(ml::error, "Invalid card code %s\n", cardCode.c_str());
              return false;
            }

            Biosmart::HDevice::UserData user1;
            user1.uid = ui64code;
            user1.card = ui64code;
            user1.name(staffName);
            user1.surname(staffSurname);
            res = hdev.AddUser(user1);
            if (res)
            {
              Message(ml::error, "Failed to add user %d (err = %d)\n", user1.uid, res);
            }
            else
            {
              usersCnt++;
              Message(ml::debug, "Added user %s %s (%s)\n", staffName.c_str(), staffSurname.c_str(), cardCode.c_str());
            }
          }

          return false;
        });

        auto gtcStop = Bio::GetTickCountMs();
        Message(ml::info, "User count %d, time = %d sec\n", usersCnt, gtcStop - gtcStart);
      }

      Message(ml::info, "Configuration is complete\n");

      /*std::this_thread::sleep_for(std::chrono::seconds(30));

      res = hdev.RemoveUser(999);
      if (res)
        Message(ml::error, "Failed to remove user %d\n", 999);
      else
        Message(ml::debug, "User %d removed\n", 999);*/

      std::this_thread::sleep_for(std::chrono::seconds(99999));
    }
    catch (std::exception& e)
    {
      Message(ml::error, "Biosmart thread exception: %s\n", e.what());
    }
  }
}

//-------------------------------------------------------------------------------------------------
} // namespace Biosmart

//-------------------------------------------------------------------------------------------------
