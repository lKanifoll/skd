/**
 * @file     osdp_encryption.hpp
 * @brief    This layer ensures OSDP encryption.
 * @details  Copyright (c) 2021 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "osdp_common.h"
#include "osdp_crypto.h"

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
namespace Encryption
{
//-------------------------------------------------------------------------------------------------
class Base
{
public:
  Base() = default;
  virtual ~Base() = default;

protected:
  static const size_t SizeofAddressMap = 128;

  struct
  {
    struct
    {
      std::string SCBK;
      std::string RND_A;
      std::string RND_B;
      std::string S_ENC;
      std::string S_MAC1;
      std::string S_MAC2;
      std::string R_MAC;
      std::string C_MAC;
    } Client[SizeofAddressMap];
  } State = {};

private:
  __disallow_copy_and_move(Base);
};

//-------------------------------------------------------------------------------------------------
class Reader : protected virtual Base
{
public:
  Reader() = default;
  virtual ~Reader() = default;

  void ParseData(Packet&& packet)
  {
    if (!ExternalParserCallback)
      return;
    if (!packet)
      return ExternalParserCallback(std::move(packet));

    if (ProcessPacket(packet))
    {
      return ExternalParserCallback(std::move(packet));
    }
    else
    {
      if (Message(ml::info, "Bad encryption:\n"))
        packet.print();

      Packet nack;
      nack.Header().ADDR = packet.Header().ADDR;
      nack.CtrlPrms() = packet.CtrlPrms();
      nack += {static_cast<unsigned char>(Osdp::RepType::NAK)};
      nack += {0x06};
      return ExternalParserCallback(std::move(nack));
    }
  }

  void BindExternalParser(const std::function<void(Packet&& dref)>& callback)
  {
    ExternalParserCallback = callback;
  }

private:
  bool ProcessPacket(Packet& packet)
  {
    try
    {
      if (packet.CtrlPrms().OutOfFlow)
        return true;

      auto addr = packet.Header().ADDR;

      if (addr >= SizeofAddressMap)
        return false;

      if (!packet.Header().CTRL.SCB)
      {
        if (State.Client[addr].R_MAC.size())
        {
          Message(ml::warning, "Not encrypted packed received within secure channel. Ignore it\n");
          return false;
        }
        return true;
      }

      if (State.Client[addr].R_MAC.empty() && packet.SEC_BLK_TYPE() < 0x11 && packet.SEC_BLK_TYPE() > 0x14)
      {
        Message(ml::warning, "Encrypted packed received within not secure channel. Ignore it\n");
        return false;
      }

      switch (packet.SEC_BLK_TYPE())
      {
      case 0x12:
      {
        if (packet.CMND() == static_cast<unsigned char>(Osdp::RepType::CCRYPT))
        {
          std::string& RND_B = State.Client[addr].RND_B;
          RND_B = {packet.DATA() + 8, packet.DATA() + 16};
          Message(ml::error, "RND_B = %s\n", Osdp::MakeDump(RND_B).c_str());
          return true;
        }
      }
      break;
      case 0x14:
      {
        if (packet.CMND() == static_cast<unsigned char>(Osdp::RepType::RMAC_I))
        {
          std::string& R_MAC = State.Client[addr].R_MAC;
          R_MAC = {packet.DATA(), packet.DATA() + packet.SizeofDATA()};
          Message(ml::debug, "RMAC_I = %s\n", Osdp::MakeDump(R_MAC).c_str());
          return true;
        }
      }
      break;
      case 0x16:
      case 0x18:
      {
        if (State.Client[addr].C_MAC.empty())
          return true;

        const std::string& S_ENC = State.Client[addr].S_ENC;
        const std::string& S_MAC1 = State.Client[addr].S_MAC1;
        const std::string& S_MAC2 = State.Client[addr].S_MAC2;
        const std::string& C_MAC = State.Client[addr].C_MAC;

        const char* packetData = packet.toString().data();
        const size_t packetSize = packet.toString().size();
        const size_t packetMacSize = 4;
        const char* packetMac = packetData + packetSize - packetMacSize;

        packet.Header().ADDR ^= 0x80;
        std::string mac = MakeMAC(packetData, packetSize - packetMacSize, C_MAC, S_MAC1, S_MAC2);
        packet.Header().ADDR ^= 0x80;

        if (0 != memcmp(mac.data(), packetMac, packetMacSize))
        {
          Message(ml::error, "Invalid MAC: %s\n", Osdp::MakeDump(mac).c_str());
          return false;
        }

        packet.ClipDataTail(4); // Delete MAC
        std::string& R_MAC = State.Client[addr].R_MAC;
        R_MAC = mac;

        Message(ml::debug, "R_MAC = %s\n", Osdp::MakeDump(R_MAC).c_str());

        if (0x18 == packet.SEC_BLK_TYPE())
        {
          DecryptPacketData(packet, S_ENC, Osdp::OnesComplement(C_MAC));
        }

        return true;
      }
      break;
      default:
      {
        Message(ml::warning, "Bad encryption block\n");
        return false;
      }
      break;
      }

      if (Message(ml::warning, "Unexpected encryption error\n"))
        packet.print();
    }
    catch (std::exception& e)
    {
      Message(ml::warning, "Exception: %s\n", e.what());
    }
    return false;
  }

private:
  __disallow_copy_and_move(Reader);

private:
  std::function<void(Packet&& dref)> ExternalParserCallback = nullptr;
};

//-------------------------------------------------------------------------------------------------
class Writer : protected virtual Base
{
public:
  Writer() = default;
  virtual ~Writer() = default;

  void WriteData(const Packet& packet)
  {
    if (!ExternalWriterCallback)
      return;

    EncryptedPacket = packet;
    ProcessPacket(EncryptedPacket);

    ExternalWriterCallback(EncryptedPacket);
  }

  void BindExternalWriter(const std::function<void(const Packet& ref)>& callback)
  {
    ExternalWriterCallback = callback;
  }

protected:
  void ProcessPacket(Packet& packet)
  {
    auto addr = packet.Header().ADDR;

    if (addr >= SizeofAddressMap)
      return;

    if (packet.Header().CTRL.SCB)
    {
      switch (packet.SEC_BLK_TYPE())
      {
      case 0x11:
      {
        if (packet.CMND() == static_cast<uint8_t>(CmdType::CHLNG))
        {
          std::string& SCBK = State.Client[addr].SCBK;
          std::string& RND_A = State.Client[addr].RND_A;
          std::string& S_ENC = State.Client[addr].S_ENC;
          std::string& S_MAC1 = State.Client[addr].S_MAC1;
          std::string& S_MAC2 = State.Client[addr].S_MAC2;

          SCBK = Make_SCBK_D();
          RND_A = {packet.DATA(), packet.DATA() + packet.SizeofDATA()};
          S_ENC = Make_S_ENC(RND_A, SCBK);
          S_MAC1 = Make_S_MAC1(RND_A, SCBK);
          S_MAC2 = Make_S_MAC2(RND_A, SCBK);

          Message(ml::error, "RND_A = %s\n", Osdp::MakeDump(RND_A).c_str());
          Message(ml::error, "S_MAC1 = %s\n", Osdp::MakeDump(S_MAC1).c_str());
          Message(ml::error, "S_MAC2 = %s\n", Osdp::MakeDump(S_MAC2).c_str());
        }
      }
      break;
      case 0x13:
      {
        ;
      }
      break;
      case 0x15:
      {
        ;
      }
      break;
      case 0x17:
      {
        ;
      }
      break;
      }

      return;
    }

    if (packet.CMND() == static_cast<uint8_t>(CmdType::KIRILLOV_SEC_RESET))
    {
      Message(ml::warning, "------------ Clear R_MAC\n");
      State.Client[addr].R_MAC.clear();
    }

    const std::string& S_ENC = State.Client[addr].S_ENC;
    const std::string& S_MAC1 = State.Client[addr].S_MAC1;
    const std::string& S_MAC2 = State.Client[addr].S_MAC2;
    const std::string& R_MAC = State.Client[addr].R_MAC;

    if (R_MAC.empty())
      return;

    // 1. Add SCB
    {
      char SCB_BLK_LEN = 2;
      char SCB_BLK_TYPE = packet.SizeofDATA() ? 0x17 : 0x15;
      const std::string scb = {SCB_BLK_LEN, SCB_BLK_TYPE};
      if (!packet.AddSecureBlock(scb))
      {
        Message(ml::warning, "AddSecureBlock failed\n");
        return;
      }
    }

    // 2. Encrypt packet data
    {
      EncryptPacketData(packet, S_ENC, Osdp::OnesComplement(R_MAC));
    }

    // 3. Add MAC
    {
      std::string& C_MAC = State.Client[addr].C_MAC;
      C_MAC = AddPacketMac(packet, R_MAC, S_MAC1, S_MAC2);
      Message(ml::debug, "C_MAC = %s\n", Osdp::MakeDump(C_MAC).c_str());
    }
  }

private:
  __disallow_copy_and_move(Writer);

private:
  std::function<void(const Packet& ref)> ExternalWriterCallback = nullptr;
  Packet EncryptedPacket;
};

//-------------------------------------------------------------------------------------------------
class Common
  : public Reader
  , public Writer
{
public:
  Common() = default;
  virtual ~Common() = default;

private:
  __disallow_copy_and_move(Common);
};

//-------------------------------------------------------------------------------------------------
} // namespace Encryption
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
