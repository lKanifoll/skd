--------------------------------------------------------------------------------
-- UPDATE STAFF PARAMETERS LUA REDIS EXTENSION                                --
--------------------------------------------------------------------------------
-- Record employee data. All KEYS and ARGV are strings
-- KEYS[1] - employee UUID
-- ARGV[1] - old cards array as JSON string
-- ARGV[2] - employee new parameters
-- ARGV[3] - token new parameters
-- ARGV[4] - replication flag ('r') to allow creation on update or nil
-- ARGV[5] - arbitration victory flag ('false'-defeat, 'true'-victory)
-- Returns nil if staff with uuid does not exist, ok if operation succeeded,
-- error and description otherwise
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local staffKey = 'staff:'..uuid
local tokenKey = 'token:'..uuid

redis.call('select', 0)

local replica = ARGV[4] == 'r'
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
  if rev_id == tokenParams.rev_id and ARGV[5] == 'true' then return nil end
else
  tokenParams.rev_id = rev_id + 1
end

local newCards = {}
for i, v in ipairs(tokenParams.cards) do
  local id = 'card:'..v

  local user = redis.call('hget', id, 'user_uuid')
  if user ~= '' and user ~= false and user ~= uuid then
    return { 'error', 'One or few of supplied cards alreay attached to another user' }
  end

  tokenParams[id] = v
  table.insert(newCards, id)
end

if #newCards ~= 0 and redis.call('exists', unpack(newCards)) ~= #newCards then
  return { 'error', 'One or few of supplied cards do not exist!' }
end

-- Remove old pin link
local pin = redis.call('hget', tokenKey, 'pin')
local savePin = tokenParams.pin == '********'
if tokenParams.pin ~= nil and pin ~= '' and not savePin and pin ~= false and pin ~= nil and tokenParams.pin ~= pin then
  redis.call('lrem', 'pin:'..pin, 0, uuid)
end

local old_car_number = redis.call('hget', tokenKey, 'car_number')
if old_car_number and old_car_number ~= tokenParams.car_number then
  if old_car_number then
    redis.call('lrem', 'staff_by_car_number:'..old_car_number, 1, uuid)
  end
  redis.call('rpush', 'staff_by_car_number:'..tokenParams.car_number, uuid)
end

-- Detach old cards from token
for i, v in ipairs(cjson.decode(ARGV[1])) do
  local id = 'card:'..v
  if redis.call('exists', id) == 1 then
    local user = redis.call('hget', id, 'user_uuid')
    if user == '' or user == false or user == uuid then
      redis.call('hset', id, 'user_uuid', '')
    end
  end
  redis.call('hdel', tokenKey, id)
end

local banned_all = redis.call('lrange', 'staff_banned_all', 0, -1)
local currentBannedInDB = false
for _, v in ipairs(banned_all) do
  if v == uuid then
    currentBannedInDB = true
    break
  end
end

-- Record staff data
local args = {}
for k, v in pairs(cjson.decode(ARGV[2])) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('del', staffKey)
redis.call('hmset', staffKey, unpack(args))

-- Attach cards to token
for i, v in ipairs(newCards) do
  redis.call('hset', v, 'user_uuid', uuid)
end

-- Create pin link
if tokenParams.pin ~= nil and tokenParams.pin ~= '' and not savePin and tokenParams.pin ~= pin then
  redis.call('rpush', 'pin:'..tokenParams.pin, uuid)
end

-- Record token data
tokenParams.cards = nil
args = {}
if tokenParams.banned ~= nil then
  table.insert(args, 'banned')
  if tokenParams.banned == true then
    table.insert(args, 1)
    if currentBannedInDB == false then redis.call('rpush', 'staff_banned_all', uuid) end
  else
    table.insert(args, '')
    if currentBannedInDB == true then redis.call('lrem', 'staff_banned_all', 1, uuid) end
  end
  tokenParams.banned = nil
end
for k, v in pairs(tokenParams) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('hmset', tokenKey, unpack(args))

if replica and not exists then
  redis.call('rpush', 'staff_all', uuid)
end

return 'ok'
