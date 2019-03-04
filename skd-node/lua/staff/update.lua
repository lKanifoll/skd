--------------------------------------------------------------------------------
-- UPDATE STAFF PARAMETERS LUA REDIS EXTENSION                                --
--------------------------------------------------------------------------------
-- Record employee data. All KEYS and ARGV are strings
-- KEYS[1] - employee UUID
-- KEYS[2] - old SNS search key
-- KEYS[3] - old department search key
-- KEYS[4] - new SNS search key
-- KEYS[5] - new department search key
-- ARGV[1] - old cards array as JSON string
-- ARGV[2] - employee new parameters
-- ARGV[3] - token new parameters
-- Returns nil if staff with uuid does not exist, ok if operation succeeded,
-- error and description otherwise
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local staffKey = 'staff:'..uuid
local tokenKey = 'token:'..uuid

if redis.call('exists', staffKey, tokenKey) ~= 2 then
  return nil
end

local tokenParams = cjson.decode(ARGV[3])
local newCards = {}
for i, v in ipairs(tokenParams.cards) do
  local id = 'card:'..v
  tokenParams[id] = v
  table.insert(newCards, id)
end

if #newCards ~= 0 and redis.call('exists', unpack(newCards)) ~= #newCards then
  return { 'error', 'One or few of supplied cards do not exist!' }
end

-- Update search keys
redis.call('del', KEYS[2], KEYS[3])
redis.call('mset', KEYS[4], KEYS[5])

-- Record staff data
local args = {}
for k, v in pairs(cjson.decode(ARGV[2])) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('hmset', staffKey, unpack(args))

-- Detach old cards from token
for i, v in ipairs(cjson.decode(ARGV[1])) do
  local id = 'card:'..v
  if redis.call('exists', id) == 1 then
    redis.call('hset', id, 'user_uuid', '')
  end
  redis.call('hdel', tokenKey, id)
end

-- Attach cards to token
for i, v in ipairs(newCards) do
  redis.call('hset', v, 'user_uuid', uuid)
end

-- Record token data
tokenParams.cards = nil
args = {}
for k, v in pairs(tokenParams) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('hmset', tokenKey, unpack(args))

return 'ok'
