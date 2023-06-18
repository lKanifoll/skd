--------------------------------------------------------------------------------
-- DELETE CARD LUA REDIS EXTENSION                                            --
--------------------------------------------------------------------------------
-- Deletes specified card. KEYS expected as strings
-- KEYS[1] - card code as string
-- Returns nil if card does not exist, otherwise two arrays:
-- 1. card parameters as string array with alternating keys and values
-- 2. affected user UUID and full name if any was affected by card deletion
--------------------------------------------------------------------------------

-- Удаленные идентификаторы формата qr и barcode нельзя создать повторно неделю
local DELETED_TTL_SECONDS = 24 * 60 * 60 * 7

local cardKey = 'card:'..KEYS[1]

redis.call('select', 0)

if redis.call('exists', cardKey) == 0 then return nil end

-- Update related access token card field and then actually delete card
local data = redis.call('hgetall', cardKey)
local uuid = redis.call('hget', cardKey, 'user_uuid')
local format = redis.call('hget', cardKey, 'format')

-- Get affected user full name if any
local name
if uuid ~= nil and uuid ~= '' then
  redis.call('hdel', 'token:'..uuid, cardKey)
  if redis.call('exists', 'staff:'..uuid) ~= 0 then
    local name = redis.call('hmget', 'staff:'..uuid, 'surname', 'name', 'second_name')
    name = name[1]..' '..name[2]..' '..name[3]
  end
  if redis.call('exists', 'token:bio:'..uuid) ~= 0 and
    redis.call('hget', 'token:bio:'..uuid, 'card_code') == KEYS[1] then
    redis.call('hdel', 'token:bio:'..uuid, 'card_code')
  end
end

if uuid ~= nil and uuid ~= '' then
  redis.call('hdel', 'token:'..uuid, 'code')
  redis.call('hdel', 'visitor:'..uuid, 'idetifier_format')
end

redis.call('del', cardKey)
redis.call('lrem', 'cards_all', 1, KEYS[1])
redis.call('lrem', 'cards_all_virtual', 1, KEYS[1])

if format == 'barcode' or format == 'qr' then
  redis.call('setex', 'card:deleted:'..KEYS[1], DELETED_TTL_SECONDS, '0')
end

local ret = {}
ret[1] = data
if uuid == '' then
  ret[2] = nil
else
  ret[2] = { uuid, name }
end

return ret
