--------------------------------------------------------------------------------
-- UPDATE VISITOR PARAMETERS LUA REDIS EXTENSION                                --
--------------------------------------------------------------------------------
-- Record employee data. All KEYS and ARGV are strings
-- KEYS[1] - user UUID
-- KEYS[2] - user type
-- KEYS[3] - user list
-- ARGV[1] - old cards array as JSON string
-- ARGV[2] - employee new parameters
-- ARGV[3] - token new parameters
-- ARGV[4] - old access profiles array as JSON string
-- ARGV[5] - replication flag ('r') to allow creation on update or nil
-- ARGV[6] - arbitration victory flag ('false'-defeat, 'true'-victory)
-- Returns nil if visitor with uuid does not exist, ok if operation succeeded,
-- error and description otherwise
--------------------------------------------------------------------------------

-- Indexes to update
local SORTABLE_COLUMNS = {'company', 'surname'}

local uuid = KEYS[1]
local userType = KEYS[2]
local userList = KEYS[3]
local staffKey = userType..':'..uuid
local tokenKey = 'token:'..uuid

redis.call('select', 0)

local replica = ARGV[5] == 'r'
local exists = redis.call('exists', staffKey, tokenKey) == 2
if not replica and not exists then
  return nil
end

local tokenParams = cjson.decode(ARGV[3])

-- On replication, check which revision to take (our or new)
local rev_id = tonumber(redis.call('hget', tokenKey, 'rev_id'))
if rev_id == false then rev_id = 0 end
if replica then
  if rev_id > tokenParams.rev_id then return nil end
  if rev_id == tokenParams.rev_id and ARGV[6] == 'true' then return nil end
else
  tokenParams.rev_id = rev_id + 1
end

local bioCard = redis.call('hget', 'token:bio:'..uuid, 'card_code')
local bioCardRemoved = true

local newCards = {}

-- Record staff data
local args = {}
local employeeParamets = cjson.decode(ARGV[2])
for k, v in pairs(employeeParamets) do
  table.insert(args, k)
  table.insert(args, v)
end

for i, v in ipairs(tokenParams.cards) do
  local id = 'card:'..v

  local user = redis.call('hget', id, 'user_uuid')
  if user ~= '' and user ~= false and user ~= uuid then
    return { 'error', 'Одна или несколько из предоставленных карт уже подключены к другому пользователю' }
  end

  if bioCard == v then
    bioCardRemoved = false
  end

  tokenParams[id] = v
  table.insert(newCards, id)
end

if #newCards ~= 0 and redis.call('exists', unpack(newCards)) ~= #newCards then
  return { 'error', 'Одна или несколько из прилагаемых карт не существуют!' }
end

-- Remove bio card
if bioCardRemoved then
  redis.call('hdel', 'token:bio:'..uuid, 'card_code')
end

-- Remove old pin link
local pin = redis.call('hget', tokenKey, 'pin')
local savePin = tokenParams.pin == '********'
if tokenParams.pin ~= nil and pin ~= '' and not savePin and pin ~= false and pin ~= nil and tokenParams.pin ~= pin then
  redis.call('lrem', 'pin:'..pin, 0, uuid)
end

local oldCarNumber = redis.call('hget', tokenKey, 'car_number')
if oldCarNumber then
  redis.call('lrem', 'visitor_by_car_number:'..oldCarNumber, 1, uuid)
  redis.call('del', tokenKey, 'car_number')
end

if tokenParams.car_number ~= nil then
  redis.call('rpush', 'visitor_by_car_number:'..tokenParams.car_number, uuid)
end

-- Detach old cards from token
for i, v in ipairs(cjson.decode(ARGV[1])) do
  local id = 'card:'..v
  if redis.call('exists', id) == 1 then
    local user = redis.call('hget', id, 'user_uuid')
    if user == '' or user == false or user == uuid then
      redis.call('hset', id, 'user_uuid', '')
      redis.call('zrem', 'indexes:identifier:user', surname..':'..v)
    end
  end
  redis.call('hdel', tokenKey, id)
end

for i, v in ipairs(cjson.decode(ARGV[4])) do
  local id = 'access_profile:'..v.uuid
  local userAccessProfile = 'access_profile:'..id..':user:'..uuid
  redis.call('hdel', tokenKey, id)
  redis.call('del', userAccessProfile)
end
for i, v in ipairs(tokenParams.access_profiles) do
  local accessProfileUuid = v.uuid
  local id = 'access_profile:'..accessProfileUuid
  tokenParams[id] = accessProfileUuid

  local userAccessProfile = 'access_profile:'..accessProfileUuid..':user:'..uuid
  redis.call('hmset', userAccessProfile, 'from', v.from, 'to', v.to, 'user_name', employeeParamets.surname..' '..employeeParamets.name, 'user_type', userType )
end
tokenParams.access_profiles = nil


-- Indexes update
for _, column in ipairs(SORTABLE_COLUMNS) do
  local oldValue = redis.call('hget', staffKey, column)

  -- For number or no value case index prefix is '0'
  if oldValue == nil or type(oldValue) == 'number' or oldValue == false then
    oldValue = '0'
  end

  redis.call('zrem', 'indexes:'..userType..':'..column, oldValue..':'..uuid)
  local value = employeeParamets[column]
  if value == nil or value == '' then
    value = 0
  end

  if type(value) == 'string' then
    redis.call('zadd', 'indexes:'..userType..':'..column, 0, value..':'..uuid)
  else
    redis.call('zadd', 'indexes:'..userType..':'..column, value, '0'..':'..uuid)
  end
end

if tokenParams.code ~= nil and tokenParams.code ~= '' then
  local user = redis.call('hget', 'card:'..tokenParams.code, 'user_uuid')
  local oldSurname = redis.call('hget', user, 'surname')
  if oldSurname ~= false and oldSurname ~= nil then
    redis.call('zrem', 'indexes:identifier:user', oldSurname..':'..tokenParams.code)
  end
  redis.call('zrem', 'indexes:identifier:user', '0:'..tokenParams.code)
  redis.call('zadd', 'indexes:identifier:user', 0, employeeParamets.surname..':'..tokenParams.code)
end

redis.call('del', staffKey)
redis.call('hmset', staffKey, unpack(args))

-- Attach cards to token
for i, v in ipairs(newCards) do
  redis.call('hset', v, 'user_uuid', uuid)
end

-- Attach code
if tokenParams.code ~= nil and tokenParams.code ~= '' then
  local id = 'card:'..tokenParams.code

  local deletedCardKey = 'card:deleted:'..tokenParams.code
  if redis.call('exists', deletedCardKey) == 1 then
    local ttlSec = redis.call('ttl', deletedCardKey)
    return { 'error', 'Идентификатор был добавлен ранее, время до возможности повторного добавления '..ttlSec..' секунд' }
  end

  local user = redis.call('hget', id, 'user_uuid')
  if user ~= '' and user ~= false and user ~= uuid then
    return { 'error', 'Идентификатор уже подключен к другому пользователю' }
  end
  local cardKey = 'card:'..tokenParams.code
  redis.call('hset', cardKey, 'user_uuid', uuid)
  redis.call('hset', cardKey, 'user_type', userType)
end

-- Create pin link
if tokenParams.pin ~= nil and tokenParams.pin ~= '' and not savePin and tokenParams.pin ~= pin then
  redis.call('rpush', 'pin:'..tokenParams.pin, uuid)
end

-- Record token data
tokenParams.cards = nil
args = {}
if tokenParams.banned == true then
  redis.call('lrem', 'visitor_banned_all', 1, uuid)
  redis.call('rpush', 'visitor_banned_all', uuid)
  tokenParams.banned = '1'
else
  redis.call('lrem', 'visitor_banned_all', 1, uuid)
  redis.call('del', tokenKey, 'banned')
  tokenParams.banned = nil
end

for k, v in pairs(tokenParams) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('hmset', tokenKey, unpack(args))

if replica and not exists then
  redis.call('rpush', userList, uuid)
end

return 'ok'
