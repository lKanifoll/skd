/**
 * @file     osdp_secure_session.hpp
 * @brief    This layer provides the OSDP secure channel session functionality
 * @details  Copyright (c) 2021 RVI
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
namespace SecureSession
{
//-------------------------------------------------------------------------------------------------
class Base
{
public:
  Base()
  {
    for (auto& x : State.Client)
    {
      x.State = DefaultConnState;
    }
  };
  virtual ~Base() = default;

protected:
  const size_t DefaultConnState = RootEntry::Instance()->Settings().SecureChannelOnly ? 1 : 6;
  static const size_t SizeofAddressMap = 128;

  struct
  {
    struct
    {
      size_t State;
      size_t TryCounter;

      std::string SCBK = Osdp::Make_SCBK_D();
      std::string RND_A;
      std::string RND_B;
      std::string S_ENC;
      std::string ClientId;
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

    ProcessInputPacket(packet);

    return ExternalParserCallback(std::move(packet));
  }

  void BindExternalParser(const std::function<void(Packet&& dref)>& callback)
  {
    ExternalParserCallback = callback;
  }

protected:
  void ProcessInputPacket(const Packet& packet)
  {
    if (packet.CtrlPrms().OutOfFlow)
      return;

    if (!packet)
      return;

    const auto addr = packet.Header().ADDR;

    if (addr == Osdp::InternalProxyAddress) // Do not use a secure session for the internal OSDP device
      return;

    auto& ConnState = State.Client[addr].State;

    switch (ConnState)
    {
    case 0:
    {
    }
    break;
    case 1:
    {
    }
    break;
    case 2:
    {
      ConnState = 1;
      if (packet.REPLY() == static_cast<unsigned char>(Osdp::RepType::CCRYPT))
      {
        if (0x12 == packet.SEC_BLK_TYPE())
        {
          const std::string& RND_A = State.Client[addr].RND_A;
          const std::string& S_ENC = State.Client[addr].S_ENC;
          std::string& RND_B = State.Client[addr].RND_B;
          std::string& ClientId = State.Client[addr].ClientId;

          ClientId = {packet.DATA(), packet.DATA() + 8};
          RND_B = {packet.DATA() + 8, packet.DATA() + 16};
          std::string ClientCryptogram = {packet.DATA() + 16, packet.DATA() + 32};

          Message(ml::error, "ClientId = %s\n", Osdp::MakeDump(ClientId).c_str());
          Message(ml::error, "ClientCryptogram = %s\n", Osdp::MakeDump(ClientCryptogram).c_str());

          if (ClientCryptogram == Osdp::MakeClientCryptogram(RND_A, RND_B, S_ENC))
          {
            ConnState = 3;
          }
        }
      }
    }
    break;
    case 3:
    {
    }
    break;
    case 4:
    {
      ConnState = 3;
      if (packet.REPLY() == static_cast<unsigned char>(Osdp::RepType::RMAC_I))
      {
        ConnState = 5;
      }
    }
    break;
    case 5:
    {
    }
    break;
    case 6:
    {
      if (packet.REPLY() == static_cast<unsigned char>(Osdp::RepType::NAK) && packet.DATA(0) == 0x06)
      {
        Message(ml::error, "Do init a new secure session\n");
        ConnState = 1;
      }

      if (1 == DefaultConnState && 0 == packet.SEC_BLK_LEN())
      {
        Message(ml::error, "Do init a new secure session\n");
        ConnState = 1;
      }
    }
    break;
    }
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

  void WriteData(Packet& packet)
  {
    if (!ExternalWriterCallback)
      return;

    ProcessOutputPacket(packet);

    ExternalWriterCallback(packet);
  }

  void BindExternalWriter(const std::function<void(Packet& ref)>& callback)
  {
    ExternalWriterCallback = callback;
  }

protected:
  void ProcessOutputPacket(Packet& packet)
  {
    const auto addr = packet.Header().ADDR;

    if (addr == Osdp::InternalProxyAddress) // Do not use a secure session for the internal OSDP device
      return;

    if (packet.CMND() == static_cast<uint8_t>(CmdType::KIRILLOV_SEC_RESET))
    {
      State.Client[addr].State = 6;
      Message(ml::warning, "------------ RESET SEC STATE\n");
    }
    auto& ConnState = State.Client[addr].State;
    auto& ConnTryCounter = State.Client[addr].TryCounter;

    if (ConnState < 1 || ConnState > 5)
    {
      return;
    }
    else
    {
      if (10 < ConnTryCounter++)
      {
        Message(ml::info, "SC ConnTryCounter is overflow addr = %d, ConnState = %zu\n", addr, ConnState);
        ConnTryCounter = 0;
        ConnState = DefaultConnState;
      }
    }

    switch (ConnState)
    {
    case 0:
    {
    }
    break;
    case 1:
    {
      std::string& RND_A = State.Client[addr].RND_A;
      std::string& S_ENC = State.Client[addr].S_ENC;
      const std::string& SCBK = State.Client[addr].SCBK;

      RND_A = Osdp::MakeRand(8);
      S_ENC = Osdp::Make_S_ENC(RND_A, SCBK);

      Osdp::Packet OutputPacket = Osdp::Packet();
      Message(ml::error, "Send CHLNG ----------------------------------------------\n");
      OutputPacket.Header() = packet.Header();
      OutputPacket.Header().CTRL.SCB = 1;
      OutputPacket += {0x03}; // SCB len
      OutputPacket += {0x11}; // SCB type
      OutputPacket += {0x00}; // SCB data
      OutputPacket += {static_cast<unsigned char>(Osdp::CmdType::CHLNG)};
      OutputPacket += RND_A;

      packet = OutputPacket;
      ConnState++;
    }
    break;
    case 2:
    {
    }
    break;
    case 3:
    {
      const std::string& RND_A = State.Client[addr].RND_A;
      const std::string& RND_B = State.Client[addr].RND_B;
      const std::string& S_ENC = State.Client[addr].S_ENC;

      Osdp::Packet OutputPacket = Osdp::Packet();
      Message(ml::error, "Send SCRYPT ----------------------------------------------\n");
      OutputPacket.Header() = packet.Header();
      OutputPacket.Header().CTRL.SCB = 1;
      OutputPacket += {0x03}; // SCB len
      OutputPacket += {0x13}; // SCB type
      OutputPacket += {0x00}; // SCB data
      OutputPacket += {static_cast<unsigned char>(Osdp::CmdType::SCRYPT)};
      OutputPacket += Osdp::MakeServerCryptogram(RND_A, RND_B, S_ENC);

      packet = OutputPacket;
      ConnState++;
    }
    break;
    case 4:
    {
    }
    break;
    case 5:
    {
      Message(ml::error, "Handshake is completed ----------------------------------------------\n");
      ConnState++;
    }
    break;
    case 6:
    {
    }
    break;
    default:
    {
      ;
    }
    break;
    }
  }

private:
  __disallow_copy_and_move(Writer);

private:
  std::function<void(Packet& ref)> ExternalWriterCallback = nullptr;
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
} // namespace SecureSession
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
