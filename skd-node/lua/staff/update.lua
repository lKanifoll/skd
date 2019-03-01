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
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local staffKey = 'staff:'..uuid
local tokenKey = 'staff:'..uuid

local tokenParams = cjson.decode(ARGV[3])
if redis.call('exists', unpack(tokenParams.cards)) ~= #tokenParams.cards then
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
end

-- Attach cards to token
for i, v in tokenParams.cards do
  redis.call('hset', 'card:'..v, 'user_uuid', uuid)
end

-- Record token data
for i, v in ipairs(tokenParams.cards) do tokenParams['card:'..v] = v end
tokenParams.cards = nil

args = {}
for k, v in pairs(cjson.decode(ARGV[3])) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('hmset', tokenKey, unpack(args))

return 'ok'
