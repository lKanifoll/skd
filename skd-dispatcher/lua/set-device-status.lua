--------------------------------------------------------------------------------
-- GET SUBDEVICES STATUS LUA REDIS EXTENSION                                  --
--------------------------------------------------------------------------------
-- Sets the youngest apb data
-- KEYS[1] - controller serial
-- ARGV[1] - status as JSON string
-- Returns 'ok'
--------------------------------------------------------------------------------

local serial = KEYS[1]
local status = cjson.decode(ARGV[1])

redis.call('select', 1)

local devices = redis.call('lrange', 'controller_devices:'..serial, 0, -1)
for i, uuid in ipairs(devices) do
  local subs = redis.call('lrange', 'device_subdevs_all:'..uuid, 0, -1)
  for j, addr in ipairs(subs) do
    local subdevKey = uuid..':'..addr
    local error = status[subdevKey]
    if error == nil then
      redis.call('hset', 'device_subdev:'..subdevKey, 'error_status', '')
      redis.call('lrem', 'devices_have_errors', 1, uuid)
    else
      redis.call('hset', 'device_subdev:'..subdevKey, 'error_status', error)
      redis.call('lrem', 'devices_have_errors', 1, uuid)
      redis.call('rpush', 'devices_have_errors', uuid)
    end
  end -- for subs
end -- for devices

return 'ok'
