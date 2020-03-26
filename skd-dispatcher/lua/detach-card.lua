--------------------------------------------------------------------------------
-- MERGE APB DATA LUA REDIS EXTENSION                                         --
--------------------------------------------------------------------------------
-- Sets the youngest apb data
-- KEYS[1] - user UUID
-- KEYS[2] - card code
-- Returns 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local code = KEYS[2]

redis.call('select', 0)

if redis.call('hget', 'card:'..code, 'disposable') ~= '1' then return 'ok' end

local cardUser = redis.call('hget', 'card:'..code, 'user_uuid')

if cardUser == uuid then
  redis.call('hset', 'card:'..code, 'user_uuid', '')
end

local token = redis.call('hgetall', 'token:'..uuid)
for k, v in pairs(token) do
  if string.find(k, 'card:', 1, true) ~= nil then
    redis.call('hdel', 'token:'..uuid, k)
    break
  end
end

return 'ok'
