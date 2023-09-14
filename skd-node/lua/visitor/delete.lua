--------------------------------------------------------------------------------
-- DELETE VISITOR LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Deletes specified employee. All KEYS and ARGV are strings
-- KEYS[1] - user UUID
-- KEYS[2] - user type
-- KEYS[3] - user list
-- ARGV[1] - access profiles uuids to detach
-- Returns 'ok' or nil if employee does not exist
--------------------------------------------------------------------------------

-- Indexes to delete
local SORTABLE_COLUMNS = { 'company', 'surname', 'last_access', 'first_access' }

local hgetall = function(key)
  local bulk = redis.call('HGETALL', key)
  local result = {}
  local nextkey
  for i, v in ipairs(bulk) do
    if i % 2 == 1 then
      nextkey = v
    else
      result[nextkey] = v
    end
  end
  return result
end

local uuid = KEYS[1]
local userType = KEYS[2]
local userList = KEYS[3]
local staffKey = userType .. ':' .. uuid
local tokenKey = 'token:' .. uuid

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

-- Detach identifier code
local tokenParams = hgetall(tokenKey)
if tokenParams.code ~= nil then
  local cardKey = 'card:' .. tokenParams.code
  redis.call('hset', cardKey, 'user_uuid', '')
  redis.call('hset', cardKey, 'user_type', '')
  local surname = redis.call('hget', staffKey, 'surname')
  if surname ~= nil and surname ~= false then
    redis.call('zrem', 'indexes:identifier:user', surname .. ':' .. tokenParams.code)
  end
  redis.call('zadd', 'indexes:identifier:user', 0, '0:' .. tokenParams.code)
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
  local auth = 'auth_user:' .. v
  if redis.call('hget', auth, 'user') == uuid then
    redis.call('hset', auth, 'user', '')
  end
end

-- Remove pin link
local pin = redis.call('hget', tokenKey, 'pin')
if pin ~= false and pin ~= nil and pin ~= '' then
  redis.call('lrem', 'pin:' .. pin, 0, uuid)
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
  redis.call('lrem', 'staff_by_car_number:' .. old_car_car_number, 1, uuid)
end

-- Delete all indexes
for _, column in ipairs(SORTABLE_COLUMNS) do
  local value = redis.call('hget', staffKey, column)
  if value ~= nil and value ~= false then
    redis.call('zrem', 'indexes:' .. userType .. ':' .. column, value .. ':' .. uuid)
    redis.call('zrem', 'indexes:' .. userType .. ':' .. column, '0:' .. uuid)
  else
    redis.call('zrem', 'indexes:' .. userType .. ':' .. column, '0:' .. uuid)
  end
end

-- Detach deleted profiles
for i, profileUuid in ipairs(cjson.decode(ARGV[1])) do
  local userAccessProfile = 'access_profile:'..profileUuid..':user:'..uuid
  redis.call('del', userAccessProfile)
end

redis.call('lrem', userList, 1, uuid)
redis.call('del', staffKey, tokenKey, tokenKey .. ':apb')
redis.call('del', 'token:bio:' .. uuid)

return 'ok'
