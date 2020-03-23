--------------------------------------------------------------------------------
-- UPDATE USER DEFINED NOTIFICATION LUA REDIS EXTENSION                       --
--------------------------------------------------------------------------------
-- Update user notification parameters
-- KEYS[1] - user notification UUID
-- ARGV[1] - new parameters
-- ARGV[2] - replication flag ('r') to allow creation on update or nil
-- ARGV[3] - arbitration virctory flag ('false'-defeat, 'true'-victory)
-- Returns nil if user notification does not exists, 'ok' if operation succeeded,
-- 'error' and description in case of error
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'user_notification:'..uuid

redis.call('select', 0)

local replica = ARGV[3] == 'r'
local exists = redis.call('exists', key) == 1
if not replica and not exists then return nil end

local params = cjson.decode(ARGV[1])
-- On replication, check which revision to take (our or new)
local rev_id = tonumber(redis.call('hget', key, 'rev_id'))
if rev_id == false then rev_id = 0 end
if replica then
  if rev_id > params.rev_id then return nil end
  if rev_id == params.rev_id and ARGV[4] == 'true' then return nil end
else
  params.rev_id = rev_id + 1
end

local subdevices = params.signal_input_devices
params.signal_input_devices = nil

-- Check subdevices
redis.call('select', 1)
for i, v in ipairs(subdevices) do
  local subKey = 'device_subdev:'..v
  if redis.call('exists', subKey) == 0 then
    return { 'error', 'One or few of supplied devices does not exist' }
  end
  local attached = redis.call('hget', key, 'notification')
  if attached ~= '' and attached ~= false and attached ~= uuid then
    return { 'error', 'One or few of supplied devices already used in another notification' }
  end
end

-- Detach old devices
redis.call('select', 0)
local oldSubs = redis.call('lrange', key..':subdevices', 0, -1)
redis.call('select', 1)
for i, v in ipairs(oldSubs) do
  local attached = redis.call('hget', 'device_subdev:'..v, 'notification')
  if attached == uuid then redis.call('hset', 'device_subdev:'..v, 'notification', '') end
end

-- Setup devices
for i, v in ipairs(subdevices) do
  redis.call('hset', 'device_subdev:'..v, 'notification', uuid)
end

redis.call('select', 0)


-- Set new parameters
local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

if params.error_code == nil then redis.call('hdel', key, 'error_code') end
redis.call('del', key)
redis.call('hmset', key, unpack(args))
redis.call('del', key..':subdevices')
if #subdevices ~= 0 then redis.call('rpush', key..':subdevices', unpack(subdevices)) end

if replica and not exists then
  redis.call('rpush', 'user_notifications_all', uuid)
end

return 'ok'
