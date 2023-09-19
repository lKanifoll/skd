/**
 * @file     osdp_crypto.cpp
 * @brief    Cryptography functions
 * @details  Copyright (c) 2021 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "osdp_crypto.h"
#include "common/entry_point.hpp"
#include "common/license.h"

#include <openssl/err.h>
#include <openssl/evp.h>
#include <openssl/rand.h>

//-------------------------------------------------------------------------------------------------
namespace Osdp
{

//-------------------------------------------------------------------------------------------------
static void OpensslFailed(void)
{
  ERR_print_errors_fp(stderr);
  throw std::runtime_error("openssl failed");
}

//-------------------------------------------------------------------------------------------------
static void Encrypt(const void* pvKey, const void* pvIcv, const void* pvData, int sizeofData, void* pvOutData)
{
  auto key = reinterpret_cast<const uint8_t*>(pvKey);
  auto icv = reinterpret_cast<const uint8_t*>(pvIcv);
  auto data = reinterpret_cast<const uint8_t*>(pvData);
  auto outData = reinterpret_cast<uint8_t*>(pvOutData);

  EVP_CIPHER_CTX *ctx = EVP_CIPHER_CTX_new();
  //EVP_CIPHER_CTX ctx;
  //EVP_CIPHER_CTX_init(&ctx);

  try
  {
    int size;
    const EVP_CIPHER* type = icv ? EVP_aes_128_cbc() : EVP_aes_128_ecb();
    if (!EVP_EncryptInit_ex(ctx, type, NULL, key, icv))
      OpensslFailed();
    if (!EVP_CIPHER_CTX_set_padding(ctx, 0))
      OpensslFailed();
    if (!EVP_EncryptUpdate(ctx, outData, &size, data, sizeofData))
      OpensslFailed();
    if (!EVP_EncryptFinal_ex(ctx, outData + size, &size))
      OpensslFailed();
  }
  catch (std::exception& e)
  {
    EVP_CIPHER_CTX_cleanup(ctx);
    throw;
  }

  EVP_CIPHER_CTX_cleanup(ctx);
}

//-------------------------------------------------------------------------------------------------
static void Decrypt(const void* pvKey, const void* pvIcv, const void* pvData, int sizeofData, void* pvOutData)
{
  auto key = reinterpret_cast<const uint8_t*>(pvKey);
  auto icv = reinterpret_cast<const uint8_t*>(pvIcv);
  auto data = reinterpret_cast<const uint8_t*>(pvData);
  auto outData = reinterpret_cast<uint8_t*>(pvOutData);

  EVP_CIPHER_CTX *ctx = EVP_CIPHER_CTX_new();

  //EVP_CIPHER_CTX ctx;
  //EVP_CIPHER_CTX_init(&ctx);

  try
  {
    int size;
    const EVP_CIPHER* type = icv ? EVP_aes_128_cbc() : EVP_aes_128_ecb();
    if (!EVP_DecryptInit_ex(ctx, type, NULL, key, icv))
      OpensslFailed();
    if (!EVP_CIPHER_CTX_set_padding(ctx, 0))
      OpensslFailed();
    if (!EVP_DecryptUpdate(ctx, outData, &size, data, sizeofData))
      OpensslFailed();
    if (!EVP_DecryptFinal_ex(ctx, outData + size, &size))
      OpensslFailed();
  }
  catch (std::exception& e)
  {
    EVP_CIPHER_CTX_cleanup(ctx);
    throw;
  }

  EVP_CIPHER_CTX_cleanup(ctx);
}

//-------------------------------------------------------------------------------------------------
std::string Make_S_ENC(const std::string& rndA, const std::string& scbk)
{
  std::string data;
  data.reserve(32);

  data += 0x01;
  data += static_cast<char>(0x82);
  data += rndA.substr(0, 6);
  data += {0, 0, 0, 0, 0, 0, 0, 0};

  Encrypt(scbk.data(), nullptr, data.data(), data.size(), const_cast<char*>(data.data()));
  return data;
}

//-------------------------------------------------------------------------------------------------
std::string Make_S_MAC1(const std::string& rndA, const std::string& scbk)
{
  std::string data;
  data.reserve(32);

  data += 0x01;
  data += 0x01;
  data += rndA.substr(0, 6);
  data += {0, 0, 0, 0, 0, 0, 0, 0};

  Encrypt(scbk.data(), nullptr, data.data(), data.size(), const_cast<char*>(data.data()));
  return data;
}

//-------------------------------------------------------------------------------------------------
std::string Make_S_MAC2(const std::string& rndA, const std::string& scbk)
{
  std::string data;
  data.reserve(32);

  data += 0x01;
  data += 0x02;
  data += rndA.substr(0, 6);
  data += {0, 0, 0, 0, 0, 0, 0, 0};

  Encrypt(scbk.data(), nullptr, data.data(), data.size(), const_cast<char*>(data.data()));
  return data;
}

//-------------------------------------------------------------------------------------------------
std::string MakeRand(int size)
{
  std::string out;
  out.resize(size);
  RAND_bytes(reinterpret_cast<uint8_t*>(const_cast<char*>(out.data())), size);
  return out;
}

//-------------------------------------------------------------------------------------------------
std::string MakeClientCryptogram(const std::string& rndA, const std::string& rndB, const std::string& key)
{
  std::string data = rndA + rndB;
  Encrypt(key.data(), nullptr, data.data(), data.size(), const_cast<char*>(data.data()));
  return data;
}

//-------------------------------------------------------------------------------------------------
std::string MakeServerCryptogram(const std::string& rndA, const std::string& rndB, const std::string& key)
{
  std::string data = rndB + rndA;
  Encrypt(key.data(), nullptr, data.data(), data.size(), const_cast<char*>(data.data()));
  return data;
}

//-------------------------------------------------------------------------------------------------
std::string MakeMAC(const char* data, size_t size, std::string icv, const std::string& smac1, const std::string& smac2)
{
  static thread_local std::string buffer;
  buffer.assign(data, size);

  const size_t chunkSize = 16; // 128 bits

  auto isPadded = [chunkSize](const std::string& buffer) -> bool {
    if (buffer.size() % chunkSize)
      return false;
    return true;
  };

  if (!isPadded(buffer))
    buffer += {static_cast<char>(0x80)};
  while (!isPadded(buffer))
    buffer += {0x00};

  if (buffer.size() > 16)
  {
    Encrypt(smac1.data(), icv.data(), buffer.data(), buffer.size() - chunkSize, const_cast<char*>(buffer.data()));
    icv = {buffer.data() + buffer.size() - chunkSize - 16, buffer.data() + buffer.size() - chunkSize};
  }

  auto lastChunk = buffer.data() + buffer.size() - chunkSize;
  Encrypt(smac2.data(), icv.data(), lastChunk, chunkSize, const_cast<char*>(lastChunk));
  return {lastChunk, lastChunk + chunkSize};
}

//-------------------------------------------------------------------------------------------------
void EncryptPacketData(Packet& packet, const std::string& key, const std::string& icv)
{
  if (0 == packet.SizeofDATA())
    return;

  const size_t chunkSize = 16; // 128 bits

  packet += {static_cast<char>(0x80)};
  while (packet.SizeofDATA() % chunkSize)
    packet += {0x00};

  Encrypt(key.data(), icv.data(), packet.DATA(), packet.SizeofDATA(), const_cast<uint8_t*>(packet.DATA()));
}

//-------------------------------------------------------------------------------------------------
void DecryptPacketData(Packet& packet, const std::string& key, const std::string& icv)
{
  if (0 == packet.SizeofDATA())
    return;

  const size_t chunkSize = 16; // 128 bits

  Decrypt(key.data(), icv.data(), packet.DATA(), packet.SizeofDATA(), const_cast<uint8_t*>(packet.DATA()));

  size_t tail = 0;
  for (int i = packet.SizeofDATA() - 1; i >= 0; i--)
  {
    if (packet.DATA(i) == 0x00)
    {
      tail++;
      continue;
    }
    if (packet.DATA(i) == 0x80)
    {
      tail++;
      break;
    }
  }
  packet.ClipDataTail(tail);
}

//-------------------------------------------------------------------------------------------------
std::string AddPacketMac(Packet& packet, std::string icv, const std::string& smac1, const std::string& smac2)
{
  char* packetMac = reinterpret_cast<char*>(const_cast<uint8_t*>(packet.DATA()) + packet.SizeofDATA());
  const size_t sizeofPckMac = 4;
  packet += {0, 0, 0, 0}; // Add place for MAC
  packet.Prepare();
  std::string mac = Osdp::MakeMAC(packet.toString().data(), packet.toString().size() - sizeofPckMac, icv, smac1, smac2);

  for (int i = 0; i < sizeofPckMac; i++)
    packetMac[i] = mac[i];

  return mac;
}

//-------------------------------------------------------------------------------------------------
std::string MakeMK()
{
  std::string hardwareId = GetBCMSerialNumber();
  std::string mk;

  if (hardwareId.empty())
    throw std::runtime_error("Invalid Hardware Id");

  while (mk.size() < 16)
    mk += hardwareId;

  mk.resize(16);
  Encrypt(Make_SCBK_D().data(), nullptr, mk.data(), mk.size(), const_cast<char*>(mk.data()));
  return mk;
}

//-------------------------------------------------------------------------------------------------
std::string MakeSCBK(const std::string& cUid)
{
  static thread_local std::string mk = MakeMK();
  std::string scbk;
  scbk.reserve(cUid.size() * 2);

  scbk += cUid;
  for (auto c : cUid)
    scbk += ~c;

  Encrypt(mk.data(), nullptr, scbk.data(), scbk.size(), const_cast<char*>(scbk.data()));
  return scbk;
}

//-------------------------------------------------------------------------------------------------
std::string OnesComplement(std::string a)
{
  for (auto& x : a)
    x = ~x;
  return a;
}

//-------------------------------------------------------------------------------------------------
} // namespace Osdp

//-------------------------------------------------------------------------------------------------
