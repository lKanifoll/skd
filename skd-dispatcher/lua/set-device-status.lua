--------------------------------------------------------------------------------
-- GET SUBDEVICES STATUS LUA REDIS EXTENSION                                  --
--------------------------------------------------------------------------------
-- Sets subdevices status
-- KEYS[1] - controller serial
-- ARGV[1] - status as JSON string
-- ARGV[2] - state as JSON string
-- Returns 'ok'
--------------------------------------------------------------------------------

local serial = KEYS[1]
local status = cjson.decode(ARGV[1])
local state = cjson.decode(ARGV[2])

redis.call('select', 1)

local devices = redis.call('lrange', 'controller_devices:'..serial, 0, -1)
for i, uuid in ipairs(devices) do
  local hasErrors = false
  local hasNotifications = false
  local subs = redis.call('lrange', 'device_subdevs_all:'..uuid, 0, -1)
  for j, addr in ipairs(subs) do
    local subdevKey = uuid..':'..addr

    -- Handle error status
    local error = status[subdevKey]
    if error == nil then
      redis.call('hset', 'device_subdev:'..subdevKey, 'error_status', '')
    else
      redis.call('hset', 'device_subdev:'..subdevKey, 'error_status', error)
      hasErrors = true
    end

    -- Handle state
    local state = state[subdevKey]
    if state == nil then
      redis.call('hset', 'device_subdev:'..subdevKey, 'state', '')
    else
      redis.call('hset', 'device_subdev:'..subdevKey, 'state', state)
    end

    -- Arm notification flag
    if not hasNotifications then
      local notification = redis.call('hget', 'device_subdev:'..subdevKey, 'notification')
      if notification ~= '' and notification ~= false and notification ~= nil then
        redis.call('select', 0)
        local type = redis.call('hget', 'user_notification:'..notification, 'sensor_type')
        redis.call('select', 1)
        local nc = type == 'NC' and state ~= '1'
        local no = type == 'NO' and state == '1'
        hasNotifications = nc or no
      end
    end

  end -- for subs

  redis.call('lrem', 'devices_have_errors', 1, uuid)
  redis.call('lrem', 'devices_have_notifications', 1, uuid)
  if hasErrors then redis.call('rpush', 'devices_have_errors', uuid) end
  if hasNotifications then redis.call('rpush', 'devices_have_notifications', uuid) end
end -- for devices

return 'ok'
