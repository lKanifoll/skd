--------------------------------------------------------------------------------
-- DELETE DEVICE LUA REDIS EXTENSION                                          --
--------------------------------------------------------------------------------
-- Deletes specified device with all it's subdevices. KEYS expected as strings
-- KEYS[1] - device UUID
-- Returns nil if device does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'device:' .. uuid
local subdevsKey = 'device_subdevs_all:' .. uuid

redis.call('select', 1)

if redis.call('exists', key) == 0 then return nil end

local controller = redis.call('hget', key, 'controller')

local subdevs = redis.call('lrange', subdevsKey, 0, -1)
for i, v in ipairs(subdevs) do
  local subdev_uuid = uuid .. ':' .. v
  local subdev_key = 'device_subdev:' .. subdev_uuid
  local access_point_uuid = redis.call('hget', subdev_key, 'access_point')

  if access_point_uuid ~= false then
    redis.call('select', 0)
    local access_point_key = 'access_point:' .. access_point_uuid
    local access_point_params = redis.call('HGETALL', access_point_key)

    for i, access_point_param in ipairs(access_point_params) do
      if access_point_param == subdev_uuid then
        redis.call('hset', access_point_key, access_point_params[i - 1], '')
      end
    end
  end

  redis.call('select', 1)
  redis.call('del', subdev_key)
end
local address = redis.call('hget', key, 'address')
redis.call('del', key, 'device_search:' .. controller .. ':' .. address, subdevsKey)
redis.call('lrem', 'devices_all', 1, uuid)
redis.call('lrem', 'devices_have_errors', 1, uuid)
redis.call('lrem', 'devices_have_notifications', 1, uuid)

-- Conroller list
redis.call('lrem', 'controller_devices:' .. controller, 1, uuid)
if redis.call('llen', 'controller_devices:' .. controller) == 0 then
  redis.call('lrem', 'devices_controllers', 1, controller)
end

return 'ok'
