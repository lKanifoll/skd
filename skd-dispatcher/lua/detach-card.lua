--------------------------------------------------------------------------------
-- MERGE APB DATA LUA REDIS EXTENSION                                         --
--------------------------------------------------------------------------------
-- Sets the youngest apb data
-- KEYS[1] - user UUID
-- KEYS[2] - card code
-- Returns 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local card = 'card:'..KEYS[2]

redis.call('select', 0)

if redis.call('hget', card, 'disposable') ~= '1' then return 'ok' end

local cardUser = redis.call('hget', card, 'user_uuid')

if cardUser == uuid then
  redis.call('hset', card, 'user_uuid', '')
  redis.call('hset', card, 'user_type', '')
end

redis.call('hdel', 'token:'..uuid, card)
redis.call('hdel', 'token:'..uuid, 'code')

return 'ok'
