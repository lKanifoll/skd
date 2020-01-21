--------------------------------------------------------------------------------
-- GET SUBDEVICES STATUS LUA REDIS EXTENSION                                  --
--------------------------------------------------------------------------------
-- Sets the youngest apb data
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
      hasNotifications = true
    end

  end -- for subs

  redis.call('lrem', 'devices_have_errors', 1, uuid)
  redis.call('lrem', 'devices_have_notifications', 1, uuid)
  if hasErrors then redis.call('rpush', 'devices_have_errors', uuid) end
  if hasNotifications then redis.call('rpush', 'devices_have_notifications', uuid) end
end -- for devices

return 'ok'
