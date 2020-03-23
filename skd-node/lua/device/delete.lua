--------------------------------------------------------------------------------
-- DELETE DEVICE LUA REDIS EXTENSION                                          --
--------------------------------------------------------------------------------
-- Deletes specified device with all it's subdevices. KEYS expected as strings
-- KEYS[1] - device UUID
-- Returns nil if device does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'device:'..uuid
local subdevsKey = 'device_subdevs_all:'..uuid

redis.call('select', 1)

if redis.call('exists', key) == 0 then return nil end

local controller = redis.call('hget', key, 'controller')

local subdevs = redis.call('lrange', subdevsKey, 0, -1)
for i, v in ipairs(subdevs) do
  redis.call('del', 'device_subdev:'..uuid..':'..v)
end
local address = redis.call('hget', key, 'address')
redis.call('del', key, 'device_search:'..controller..':'..address, subdevsKey)
redis.call('lrem', 'devices_all', 1, uuid)
redis.call('lrem', 'devices_have_errors', 1, uuid)
redis.call('lrem', 'devices_have_notifications', 1, uuid)

-- Conroller list
redis.call('lrem', 'controller_devices:'..controller, 1, uuid)
if redis.call('llen', 'controller_devices:'..controller) == 0 then
  redis.call('lrem', 'devices_controllers', 1, controller)
end

return 'ok'
