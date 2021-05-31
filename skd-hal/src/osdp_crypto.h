/**
 * @file     osdp_common.h
 * @brief    Cryptography functions
 * @details  Copyright (c) 2021 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "osdp_common.h"
#include "osdp_packet.hpp"

#include <string>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{
//-------------------------------------------------------------------------------------------------
const inline std::string Make_SCBK_D()
{
  return {0x30, 0x31, 0x32, 0x33, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3A, 0x3B, 0x3C, 0x3D, 0x3E, 0x3F};
}

std::string Make_S_ENC(const std::string& rndA, const std::string& scbk);
std::string Make_S_MAC1(const std::string& rndA, const std::string& scbk);
std::string Make_S_MAC2(const std::string& rndA, const std::string& scbk);

std::string MakeRand(int size);
std::string MakeClientCryptogram(const std::string& rndA, const std::string& rndB, const std::string& sEnc);
std::string MakeServerCryptogram(const std::string& rndA, const std::string& rndB, const std::string& sEnc);
std::string MakeMK();
std::string MakeSCBK(const std::string& cUid);

void EncryptPacketData(Packet& packet, const std::string& key, const std::string& icv);
void DecryptPacketData(Packet& packet, const std::string& key, const std::string& icv);
std::string MakeMAC(const char* data, size_t size, std::string icv, const std::string& smac1, const std::string& smac2);
std::string AddPacketMac(Packet& packet, std::string icv, const std::string& smac1, const std::string& smac2);
std::string OnesComplement(std::string a);

//-------------------------------------------------------------------------------------------------
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
