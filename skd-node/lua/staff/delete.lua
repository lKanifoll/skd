--------------------------------------------------------------------------------
-- DELETE STAFF LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Deletes specified employee. All KEYS and ARGV are strings
-- KEYS[1] - user UUID
-- KEYS[2] - user type
-- KEYS[3] - user list
-- ARGV[1] - access profiles to detach
-- Returns 'ok' or nil if employee does not exist
--------------------------------------------------------------------------------

local split = function (inputstr, sep)
  if sep == nil then
          sep = "%s"
  end
  local t={}
  for str in string.gmatch(inputstr, "([^"..sep.."]+)") do
          table.insert(t, str)
  end
  return t
end

local hgetall = function (key)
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
local staffKey = userType..':'..uuid
local tokenKey = 'token:'..uuid

redis.call('select', 0)

if redis.call('exists', staffKey) == 0 then return nil end

-- Get attached cards from token
local params = redis.call('hgetall', tokenKey)
local cards = {}
for i, v in ipairs(params) do
  if string.find(v, 'card:', 1, true) ~= nil then
    local surname = redis.call('hget', staffKey, 'surname')
    local code = split(v, ':')[2]
    if surname ~= nil and surname ~= false then
      redis.call('zrem', 'indexes:identifier:user', surname..':'..code)
    end
    redis.call('zadd', 'indexes:identifier:user', 0, '0:'..code)
    table.insert(cards, v)
  end
end

-- Detach identifier code
local tokenParams = hgetall(tokenKey)
if tokenParams.code ~= nil then
  local cardKey = 'card:'..tokenParams.code
  redis.call('hset', cardKey, 'user_uuid', '')
  redis.call('hset', cardKey, 'user_type', '')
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

-- Detach profiles
for i, profile in ipairs(cjson.decode(ARGV[1])) do
  local userAccessProfile = 'access_profile:'..profile.uuid..':user:'..uuid
  redis.call('del', userAccessProfile)
end

local surname = redis.call('hget', staffKey, 'surname')
redis.call('zrem', 'indexes:'..userType..':surname', surname..':'..uuid)

redis.call('lrem', userList, 1, uuid)
redis.call('del', staffKey, tokenKey, tokenKey..':apb')
redis.call('del', 'token:bio:'..uuid)

return 'ok'
