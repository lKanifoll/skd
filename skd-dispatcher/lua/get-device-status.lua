--------------------------------------------------------------------------------
-- GET SUBDEVICES STATUS LUA REDIS EXTENSION                                  --
--------------------------------------------------------------------------------
-- Sets the youngest apb data
-- KEYS[1] - controller serial
-- Returns { <dev_uuid>:<sub_address>, ... }
--------------------------------------------------------------------------------

local serial = KEYS[1]

redis.call('select', 1)

local status = {}
local devices = redis.call('lrange', 'controller_devices:'..serial, 0, -1)
for i, uuid in ipairs(devices) do
  local subs = redis.call('lrange', 'device_subdevs_all:'..uuid, 0, -1)
  for j, addr in ipairs(subs) do
    local key = uuid..':'..addr
    local error = redis.call('hget', 'device_subdev:'..key, 'error_status')
    if error and error ~= '' and error ~= nil then table.insert(status, key) table.insert(status, error) end
  end -- for subs
end -- for controller devices

return status
