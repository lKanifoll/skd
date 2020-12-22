/**
 * @file     redis_client.hpp
 * @brief
 * @details  Copyright (c) 2019-2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "advanced/entry_point.hpp"
#include "runtime/task_config.h"

#include <hiredis/hiredis.h>

#include <atomic>
#include <functional>
#include <string>
#include <type_traits>

#include <cstdio>
#include <cstring>

//-------------------------------------------------------------------------------------------------
namespace Redis
{

//-------------------------------------------------------------------------------------------------
class Client
{
public:
  Client(const char* ip = "localhost", int port = 6379, const struct timeval tv = {1, 0})
  {
    try
    {
      if (!(Context = redisConnectWithTimeout(ip, port, tv)))
        throw std::runtime_error("Can't allocate redis context: " + std::string(strerror(errno)));

      if (Context->err)
        throw std::runtime_error("Redis connection error: " + std::string(Context->errstr));
    }
    catch (std::exception& e)
    {
      ClientRelease();
      throw;
    }
  }

  ~Client()
  {
    ClientRelease();
  }

  bool PING()
  {
    bool res = false;
    redisReply* rReply = nullptr;
    try
    {
      if (!(rReply = reinterpret_cast<redisReply*>(redisCommand(Context, "PING"))))
        throw std::runtime_error("Can't execute redis command: " + std::string(strerror(errno)));
      if (REDIS_REPLY_ERROR == rReply->type)
        throw std::runtime_error(rReply->str);
      if ("PONG" == std::string(rReply->str, rReply->len))
        res = true;
      freeReplyObject(rReply);
    }
    catch (std::exception& e)
    {
      if (rReply)
        freeReplyObject(rReply);
    }
    return res;
  }

  void SELECT(int index)
  {
    redisReply* rReply = nullptr;
    try
    {
      if (!(rReply = reinterpret_cast<redisReply*>(redisCommand(Context, "SELECT %d", index))))
        throw std::runtime_error("Can't execute redis command: " + std::string(strerror(errno)));
      if (REDIS_REPLY_ERROR == rReply->type)
        throw std::runtime_error(rReply->str);
      freeReplyObject(rReply);
    }
    catch (std::exception& e)
    {
      if (rReply)
        freeReplyObject(rReply);
      throw;
    }
  }

  void HSET(const std::string& key, const std::string& field, const std::string& value)
  {
    redisReply* rReply = nullptr;
    try
    {
      if (!(rReply = reinterpret_cast<redisReply*>(
                redisCommand(Context, "HSET %s %s %s", key.c_str(), field.c_str(), value.c_str()))))
        throw std::runtime_error("Can't execute redis command: " + std::string(strerror(errno)));
      if (REDIS_REPLY_ERROR == rReply->type)
        throw std::runtime_error(rReply->str);
      freeReplyObject(rReply);
    }
    catch (std::exception& e)
    {
      if (rReply)
        freeReplyObject(rReply);
      throw;
    }
  }

  void KEYS(const std::string& pattern, auto fn)
  {
    redisReply* rReply = nullptr;
    try
    {
      if (!(rReply = reinterpret_cast<redisReply*>(redisCommand(Context, "KEYS %s", pattern.c_str()))))
        throw std::runtime_error("can't execute redis command: " + std::string(strerror(errno)));
      if (REDIS_REPLY_ERROR == rReply->type)
        throw std::runtime_error(rReply->str);

      for (int i = 0; i < rReply->elements; i++)
      {
        const std::string val(rReply->element[i]->str, rReply->element[i]->len);
        if (fn(val))
          break;
      }

      freeReplyObject(rReply);
    }
    catch (std::exception& e)
    {
      if (rReply)
        freeReplyObject(rReply);
      throw;
    }
  }

  void HGETALL(const std::string& key, auto fn)
  {
    redisReply* rReply = nullptr;
    try
    {
      if (!(rReply = reinterpret_cast<redisReply*>(redisCommand(Context, "HGETALL %s", key.c_str()))))
        throw std::runtime_error("can't execute redis command: " + std::string(strerror(errno)));
      if (REDIS_REPLY_ERROR == rReply->type)
        throw std::runtime_error(rReply->str);

      for (int i = 0; i < rReply->elements; i += 2)
      {
        const std::string key(rReply->element[i]->str, rReply->element[i]->len);
        const std::string val(rReply->element[i + 1]->str, rReply->element[i + 1]->len);
        if (fn(key, val))
          break;
      }

      freeReplyObject(rReply);
    }
    catch (std::exception& e)
    {
      if (rReply)
        freeReplyObject(rReply);
      throw;
    }
  }

  void LRANGE(const std::string& key, int start, int stop, auto fn)
  {
    redisReply* rReply = nullptr;
    try
    {
      if (!(rReply = reinterpret_cast<redisReply*>(redisCommand(Context, "LRANGE %s %d %d", key.c_str(), start, stop))))
        throw std::runtime_error("can't execute redis command: " + std::string(strerror(errno)));
      if (REDIS_REPLY_ERROR == rReply->type)
        throw std::runtime_error(rReply->str);

      for (int i = 0; i < rReply->elements; i++)
      {
        const std::string val(rReply->element[i]->str, rReply->element[i]->len);
        if (fn(val))
          break;
      }

      freeReplyObject(rReply);
    }
    catch (std::exception& e)
    {
      if (rReply)
        freeReplyObject(rReply);
      throw;
    }
  }

  std::string GET(const std::string& key)
  {
    std::string out;
    redisReply* rReply = nullptr;
    try
    {
      if (!(rReply = reinterpret_cast<redisReply*>(redisCommand(Context, "GET %s", key.c_str()))))
        throw std::runtime_error("can't execute redis command: " + std::string(strerror(errno)));
      if (REDIS_REPLY_ERROR == rReply->type)
        throw std::runtime_error(rReply->str);

      out = std::string(rReply->str, rReply->len);

      freeReplyObject(rReply);
    }
    catch (std::exception& e)
    {
      if (rReply)
        freeReplyObject(rReply);
      throw;
    }

    return out;
  }

  std::string HGET(const std::string& var, const std::string& key)
  {
    std::string out;
    redisReply* rReply = nullptr;
    try
    {
      if (!(rReply = reinterpret_cast<redisReply*>(redisCommand(Context, "HGET %s %s", var.c_str(), key.c_str()))))
        throw std::runtime_error("can't execute redis command: " + std::string(strerror(errno)));
      if (REDIS_REPLY_ERROR == rReply->type)
        throw std::runtime_error(rReply->str);

      out = std::string(rReply->str, rReply->len);

      freeReplyObject(rReply);
    }
    catch (std::exception& e)
    {
      if (rReply)
        freeReplyObject(rReply);
      throw;
    }

    return out;
  }

  long long LLEN(const std::string& key)
  {
    long long out = 0;
    redisReply* rReply = nullptr;
    try
    {
      if (!(rReply = reinterpret_cast<redisReply*>(redisCommand(Context, "LLEN %s", key.c_str()))))
        throw std::runtime_error("can't execute redis command: " + std::string(strerror(errno)));
      if (REDIS_REPLY_ERROR == rReply->type)
        throw std::runtime_error(rReply->str);

      out = rReply->integer;

      freeReplyObject(rReply);
    }
    catch (std::exception& e)
    {
      if (rReply)
        freeReplyObject(rReply);
      throw;
    }

    return out;
  }

protected:
  void ClientRelease()
  {
    if (Context)
      redisFree(Context);
    Context = nullptr;
  }

private:
  Client(Client&&) = delete;
  Client(const Client&) = delete;
  Client& operator=(Client&&) = delete;
  Client& operator=(const Client&) = delete;

private:
  redisContext* Context = nullptr;
};

//-------------------------------------------------------------------------------------------------
} // namespace Redis

//-------------------------------------------------------------------------------------------------
