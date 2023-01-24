--------------------------------------------------------------------------------
-- CREATE STAFF LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Checks employee for existence and if it does not exist - creates new
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - employee UUID
-- ARGV[1] - employee data as JSON string
-- ARGV[2] - token data as JSON string
-- Returns nil if employee already exists, 'ok' if operation succeeded,
-- 'error' and '<error description>' if some of supplied cards does not exist
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local staffKey = 'staff:'..uuid
local tokenKey = 'token:'..uuid

redis.call('select', 0)

local staffExists, tokenExists = redis.call('exists', staffKey, tokenKey)
if staffExists ~= 0 then return nil end

local staffArgs = {}
local employeeData = cjson.decode(ARGV[1])
for k, v in pairs(employeeData) do
  table.insert(staffArgs, k)
  table.insert(staffArgs, v)
end

local tokenParams = cjson.decode(ARGV[2])
tokenParams.rev_id = 0

local cards = {}
for i, v in ipairs(tokenParams.cards) do
  local id = 'card:'..v

  local user = redis.call('hget', id, 'user_uuid')
  if user ~= '' and user ~= false and user ~= uuid then
    return { 'error', 'Одна или несколько из предоставленных карт уже подключены к другому пользователю' }
  end

  table.insert(cards, id)
  tokenParams[id] = v
end
tokenParams.cards = nil

-- Check cards for existence
if #cards ~= 0 and redis.call('exists', unpack(cards)) ~= #cards then
  return { 'error', 'Одна или несколько из прилагаемых карт не существуют!' }
end

-- Attach cards
for i, v in ipairs(cards) do
  redis.call('hset', v, 'user_uuid', uuid)
end

-- Create pin link
if tokenParams.pin ~= nil and tokenParams.pin ~= '' then
  redis.call('rpush', 'pin:'..tokenParams.pin, uuid)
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
  redis.call('rpush', 'staff_by_car_number:'..tokenParams.car_number, uuid)
end

redis.call('rpush', 'staff_all', uuid)
redis.call('hmset', staffKey, unpack(staffArgs))
redis.call('hmset', tokenKey, unpack(tokenArgs))
redis.call('zadd', 'indexes:staff:surname', 0, employeeData.surname..':'..uuid)

return 'ok'
