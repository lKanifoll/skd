/**
 * @file     license.cpp
 * @brief
 * @details  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#include "license.h"

#include <openssl/aes.h>
#include <openssl/bio.h>
#include <openssl/err.h>
#include <openssl/evp.h>
#include <openssl/pem.h>
#include <openssl/rsa.h>
#include <openssl/ssl.h>

#include <algorithm>
#include <cstring>
#include <fstream>
#include <iostream>

//------------------------------------------------------------------------------------------------
std::string GetBCMSerialNumber()
{
  try
  {
    std::ifstream stream("/home/writable/uuid");

    while (!stream.eof())
    {
      std::string line;
      std::getline(stream, line);
      return line;
      //if ("Serial" == line.substr(0, 6))
      //{
      //  std::string serial = line.substr(line.find(": ") + 2);
      //  serial = serial.substr(serial.size() - 8, 8);
      //  if (!serial.empty())
      //    return serial;
      //}
    }
  }
  catch (std::exception&)
  {
    ;
  }

  return "";
}

//-------------------------------------------------------------------------------------------------
std::string publicKey = R"(-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAzUv5r8i21jDHh0oCJddo
ctHLaLOz02vs8pR4HqJHCbPOFgWlwcn8Yo14er59TyO+w2qf6284G0e24klZqbzR
P5t0c2GVMBtvqU4voMTM1fgD8yGiUVICyz9lEwncMz1+dgvTxdZ3HVL3mDZdmHwn
6nQ3Y9cVB3BVClBasWSr7q+/qhI1Qm3T+GoIpLPZRcB3VFDyldgVeWGeOI6njebn
dwk6wETcf9Ryjl32DN0H6efOxsaGpdrK7YGc8NsncBJ6S0HzWX/vzCgimw+nM4Wc
m7oknccRjgmoJpXV1MHywZwhlFyz9ALNRWsb7OjM9gMaHsgeFDjAPDbs1pwpwtAx
1wIDAQAB
-----END PUBLIC KEY-----)";

//-------------------------------------------------------------------------------------------------
#if OPENSSL_VERSION_NUMBER < 0x10100000L
void EVP_MD_CTX_free(EVP_MD_CTX* ctx)
{
  EVP_MD_CTX_cleanup(ctx);
  OPENSSL_free(ctx);
}
#endif

//-------------------------------------------------------------------------------------------------
RSA* CreatePublicRSA(const std::string& key)
{
  RSA* rsa = nullptr;
  BIO* keybio = BIO_new_mem_buf(key.c_str(), -1);
  if (keybio)
  {
    rsa = PEM_read_bio_RSA_PUBKEY(keybio, &rsa, nullptr, nullptr);
    BIO_free(keybio);
  }
  return rsa;
}

//-------------------------------------------------------------------------------------------------
std::string Base64Decode(const std::string& b64message)
{
  std::string out((b64message.size() * 3) / 4, '\0');

  BIO* bio = BIO_new_mem_buf(b64message.c_str(), -1);
  BIO* b64 = BIO_new(BIO_f_base64());
  bio = BIO_push(b64, bio);
  int length = BIO_read(bio, const_cast<char*>(out.data()), b64message.size());
  BIO_free_all(bio);

  return (length > 0) ? out.resize(length), out : "";
}

//-------------------------------------------------------------------------------------------------
bool CheckSignatureRSA(EVP_PKEY* pubKey, const std::string& message, const std::string& signature)
{
  EVP_MD_CTX* m_RSAVerifyCtx = EVP_MD_CTX_create();

  if (EVP_DigestVerifyInit(m_RSAVerifyCtx, nullptr, EVP_sha512(), nullptr, pubKey) <= 0)
  {
    EVP_MD_CTX_free(m_RSAVerifyCtx);
    return false;
  }

  if (EVP_DigestVerifyUpdate(m_RSAVerifyCtx, message.data(), message.size()) <= 0)
  {
    EVP_MD_CTX_free(m_RSAVerifyCtx);
    return false;
  }

  int AuthStatus =
      EVP_DigestVerifyFinal(m_RSAVerifyCtx, reinterpret_cast<const unsigned char*>(signature.data()), signature.size());

  EVP_MD_CTX_free(m_RSAVerifyCtx);
  return AuthStatus == 1;
}

//-------------------------------------------------------------------------------------------------
bool CheckSignature(std::string publicKey, const std::string& message, const std::string& b64signature)
{
  bool result = false;
  EVP_PKEY* pubKey = EVP_PKEY_new();
  if (pubKey)
  {
    RSA* publicRSA = CreatePublicRSA(publicKey);
    if (publicRSA)
    {
      EVP_PKEY_assign_RSA(pubKey, publicRSA);
      result = CheckSignatureRSA(pubKey, message, Base64Decode(b64signature));
    }
    EVP_PKEY_free(pubKey);
  }

  return result;
}

//-------------------------------------------------------------------------------------------------
bool CheckLicense(const std::string& serial, const std::string& license, const std::string& signature)
{
  std::string line = serial + license + GetBCMSerialNumber();
  std::transform(line.begin(), line.end(), line.begin(), ::toupper);

  return CheckSignature(publicKey, line, signature + "\n");
}

//-------------------------------------------------------------------------------------------------
