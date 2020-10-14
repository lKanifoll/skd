--------------------------------------------------------------------------------
-- CREATE USER DEFINED NOTIFICATION LUA REDIS EXTENSION                       --
--------------------------------------------------------------------------------
-- Checks user notification for existence and if it does not exist - creates new
-- KEYS[1] - user notification UUID
-- ARGV[1] - user notification data as JSON string
-- Returns nil if user notification already exists, 'ok' if operation succeeded,
-- 'error' and description in case of error
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'user_notification:'..uuid

redis.call('select', 0)
if redis.call('exists', key) == 1 then return nil end

-- Set parameters
local params = cjson.decode(ARGV[1])
local subdevices = params.signal_input_devices
params.rev_id = 0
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

-- Setup devices
for i, v in ipairs(subdevices) do
  redis.call('hset', 'device_subdev:'..v, 'notification', uuid)
end

redis.call('select', 0)

-- Setup parameters
local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('hmset', key, unpack(args))
redis.call('del', key..':subdevices')
if #subdevices ~= 0 then redis.call('rpush', key..':subdevices', unpack(subdevices)) end
redis.call('rpush', 'user_notifications_all', uuid)

return 'ok'
