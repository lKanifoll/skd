--------------------------------------------------------------------------------
-- DELETE STAFF LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Deletes specified employee. All KEYS and ARGV are strings
-- KEYS[1] - employee UUID
-- Returns 'ok' or nil if employee does not exist
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local staffKey = 'staff:'..uuid
local tokenKey = 'token:'..uuid

redis.call('select', 0)

if redis.call('exists', staffKey) == 0 then return nil end

-- Get attached cards from token
local params = redis.call('hgetall', tokenKey)
local cards = {}
for i, v in ipairs(params) do
  if string.find(v, 'card:', 1, true) ~= nil then
    table.insert(cards, v)
  end
end

-- Detach found cards
for i, v in ipairs(cards) do
  local user = redis.call('hget', v, 'user_uuid')
  if user == '' or user == false or user == uuid then
    redis.call('hset', v, 'user_uuid', '')
  end
end

-- Detach authorzation user
for i, v in ipairs(redis.call('lrange', 'auth_users_all', 0, -1)) do
  local auth = 'auth_user:'..v
  if redis.call('hget', auth, 'user') == uuid then
    redis.call('hset', auth, 'user', '')
  end
end

-- Remove pin link
local pin = redis.call('hget', tokenKey, 'pin')
if pin ~= false and pin ~= nil and pin ~= '' then
  redis.call('lrem', 'pin:'..pin, 0, uuid)
end

local banned_all = redis.call('lrange', 'staff_banned_all', 0, -1)
for _, v in ipairs(banned_all) do
  if v == uuid then
    redis.call('lrem', 'staff_banned_all', 1, uuid)
    break
  end
end

local old_car_car_number = redis.call('hget', tokenKey, 'car_number')
if old_car_car_number then
  redis.call('lrem', 'staff_by_car_number:'..old_car_car_number, 1, uuid)
end

local surname = redis.call('hget', staffKey, 'surname')
redis.call('zrem', 'indexes:staff:surname', surname..':'..uuid)

redis.call('lrem', 'staff_all', 1, uuid)
redis.call('del', staffKey, tokenKey, tokenKey..':apb')
redis.call('del', 'token:bio:'..uuid)

return 'ok'
