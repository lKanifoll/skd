--------------------------------------------------------------------------------
-- CREATE EVENT LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Checks event for existence and if it does not exist - creates new
-- KEYS[1] - event UUID
-- KEYS[2] - Date now in milliseconds
-- ARGV[1] - event type
-- ARGV[2] - event data as JSON string
-- ARGV[3] - replace existing event flag ('r' to replace)
-- Returns nil if event already exists, 'ok' if operation succeeded
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local now = KEYS[2]
local type = ARGV[1]
local replace = ARGV[3] == 'r'
local key = type..'_event:'..uuid

redis.call('select', 2)

local params = cjson.decode(ARGV[2])
params.detach_card = nil

-- On access ALLOWED can only rewrite REQUEST
if replace and type == 'access' and params.type == 'ALLOWED' then
  local type = redis.call('hget', key, 'type')
  if type == 'EXECUTED' or type == 'UNEXECUTED' or type == 'PARTIALLY EXECUTED' then return 'ok' end
end

local timestamp = params.timestamp
if tonumber(timestamp) > tonumber(now) then
  timestamp = now
  params.timestamp = now
end

local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

if redis.call('exists', key) == 1 then
  if replace then
    redis.call('del', key)
  else
    return nil
  end
end

local timestamp = params.timestamp
if tonumber(timestamp) > tonumber(now) then
  timestamp = now
  args.timestamp = now
end

redis.call('hmset', key, unpack(args))
redis.call('zadd', type, timestamp, uuid)

-- Записываем проходы по типам пользователей в отдельные zset
if (type == 'access' and params.type == 'EXECUTED' and params.user_type ~= nil) then
  redis.call('zadd', params.user_type..'_'..type, timestamp, uuid)
end

return 'ok'
