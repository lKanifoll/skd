--------------------------------------------------------------------------------
-- CREATE VISITOR LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Checks employee for existence and if it does not exist - creates new
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - employee UUID
-- KEYS[2] - user type
-- KEYS[3] - user list
-- ARGV[1] - employee data as JSON string
-- ARGV[2] - token data as JSON string
-- Returns nil if employee already exists, 'ok' if operation succeeded,
-- 'error' and '<error description>' if some of supplied cards does not exist
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local userType = KEYS[2]
local userList = KEYS[3]
local staffKey = userType .. ':' .. uuid
local tokenKey = 'token:' .. uuid

-- Indexes to create
local SORTABLE_COLUMNS = { 'company', 'surname', 'last_access', 'first_access' }

redis.call('select', 0)

local staffExists, tokenExists = redis.call('exists', staffKey, tokenKey)
if staffExists ~= 0 then return nil end

local staffArgs = {}
local visitorData = cjson.decode(ARGV[1])
for k, v in pairs(visitorData) do
  table.insert(staffArgs, k)
  table.insert(staffArgs, v)
end

local function has_value(tab, val)
  for index, value in ipairs(tab) do
    if value == val then
      return true
    end
  end

  return false
end


local tokenParams = cjson.decode(ARGV[2])
tokenParams.rev_id = 0

local cards = {}
for i, v in ipairs(tokenParams.cards) do
  local id = 'card:' .. v

  local user = redis.call('hget', id, 'user_uuid')
  if user ~= '' and user ~= false and user ~= uuid then
    return { 'error', 'Одна или несколько из предоставленных карт уже подключены к другому пользователю' }
  end

  table.insert(cards, id)
  tokenParams[id] = v
end
tokenParams.cards = nil

for i, v in ipairs(tokenParams.access_profiles) do
  local accessProfileUuid = v.uuid
  local id = 'access_profile:'..accessProfileUuid
  local userAccessProfile = 'access_profile:'..accessProfileUuid..':user:'..uuid

  redis.call('hmset', userAccessProfile, 'user_name', visitorData.surname..' '..visitorData.name, 'user_type', userType  )
  if type(v.from) == 'string' or type(v.from) == 'number' then
    redis.call('hset', userAccessProfile, 'from', v.from)
  end

  if type(v.to) == 'string' or type(v.to) == 'number' then
    redis.call('hset', userAccessProfile, 'to', v.to)
  end

  tokenParams[id] = accessProfileUuid
end
tokenParams.access_profiles = nil

-- Check cards for existence
if #cards ~= 0 and redis.call('exists', unpack(cards)) ~= #cards then
  return { 'error', 'Одна или несколько из прилагаемых карт не существуют!' }
end

-- Attach code
if tokenParams.code ~= nil and tokenParams.code ~= '' then
  local id = 'card:' .. tokenParams.code
  local user = redis.call('hget', id, 'user_uuid')
  if user ~= '' and user ~= false and user ~= uuid then
    return { 'error', 'Идентификатор уже подключен к другому пользователю' }
  end
  local cardKey = 'card:' .. tokenParams.code
  redis.call('hset', cardKey, 'user_uuid', uuid)
  redis.call('hset', cardKey, 'user_type', userType)

  redis.call('zrem', 'indexes:identifier:user', '0:' .. tokenParams.code)
  redis.call('zadd', 'indexes:identifier:user', 0, visitorData.surname .. ':' .. tokenParams.code)
end

-- Attach cards
for i, v in ipairs(cards) do
  redis.call('hset', v, 'user_uuid', uuid)
end

--Create pin link
if tokenParams.pin ~= nil and tokenParams.pin ~= '' then
  redis.call('rpush', 'pin:' .. tokenParams.pin, uuid)
end

local tokenArgs = {}
if tokenParams.banned ~= nil then
  table.insert(tokenArgs, 'banned')
  if tokenParams.banned == true then
    table.insert(tokenArgs, 1)
    redis.call('rpush', 'staff_banned_all', uuid)
  else
    table.insert(tokenArgs, '')
  end
  tokenParams.banned = nil
end
for k, v in pairs(tokenParams) do
  table.insert(tokenArgs, k)
  table.insert(tokenArgs, v)
end

if tokenParams.car_number ~= nil then
  redis.call('rpush', 'visitor_by_car_number:' .. tokenParams.car_number, uuid)
end

redis.call('rpush', userList, uuid)
redis.call('hmset', staffKey, unpack(staffArgs))
redis.call('hmset', tokenKey, unpack(tokenArgs))

for _, column in ipairs(SORTABLE_COLUMNS) do
  local value = visitorData[column]
  -- If no visitor data field save as 0 index value
  if visitorData[column] == nil or visitorData[column] == '' then
    value = 0
  end

  if type(value) == 'string' then
    redis.call('zadd', 'indexes:' .. userType .. ':' .. column, 0, value .. ':' .. uuid)
  else
    redis.call('zadd', 'indexes:' .. userType .. ':' .. column, value, '0' .. ':' .. uuid)
  end
end

return 'ok'
