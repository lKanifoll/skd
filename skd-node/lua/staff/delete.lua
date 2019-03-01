--------------------------------------------------------------------------------
-- DELETE STAFF LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Deletes specified employee. All KEYS and ARGV are strings
-- KEYS[1] - employee UUID
-- KEYS[2] - SNS search key
-- KEYS[3] - department search key
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local staffKey = 'staff:'..uuid
local tokenKey = 'token:'..uuid

-- Get attached cards from token
local params = redis.call('hgetall', tokenKey)
local cards = {}
for i, v in ipairs(params) do
  if string.find(v, 'card:') ~= nil then
    table.insert(cards, v)
  end
end

-- Detach found cards
for i, v in ipairs(cards) do
  redis.call('hset', v, 'user_uuid', '')
end

redis.call('lrem', 'staff_all', 1, uuid)
redis.call('del', staffKey, tokenKey, KEYS[2], KEYS[3])

return 'ok'
