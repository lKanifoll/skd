--------------------------------------------------------------------------------
-- GET SUBDEVICES STATUS LUA REDIS EXTENSION                                  --
--------------------------------------------------------------------------------
-- Gets controller devices error statuses
-- KEYS[1] - controller serial
-- Returns { {<dev_uuid>:<sub_address>, ...}, {<dev_uuid>:<sub_address>, ...} }
--------------------------------------------------------------------------------

local serial = KEYS[1]

redis.call('select', 1)

local status = {}
local state = {}
local devices = redis.call('lrange', 'controller_devices:'..serial, 0, -1)
for i, uuid in ipairs(devices) do
  local subs = redis.call('lrange', 'device_subdevs_all:'..uuid, 0, -1)
  for j, addr in ipairs(subs) do
    local key = uuid..':'..addr
    local error = redis.call('hget', 'device_subdev:'..key, 'error_status')
    if error and error ~= '' and error ~= nil then table.insert(status, key) table.insert(status, error) end
    if redis.call('hget', 'device_subdev:'..key, 'state') == '1' then table.insert(state, key) table.insert(state, '1') end
  end -- for subs
end -- for controller devices

return { status, state }
