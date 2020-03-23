--------------------------------------------------------------------------------
-- REMOVE SUBDEVICE ERROR STATUS LUA REDIS EXTENSION                          --
--------------------------------------------------------------------------------
-- Removes subdevice error status and device from error list if needed
-- KEYS[1] - device UUID
-- KEYS[2] - subdevice address
-- Returns 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local subAddr = KEYS[2]

redis.call('select', 1)

redis.call('hdel', 'device_subdev:'..uuid..':'..subAddr, 'error_status')
local subs = redis.call('lrange', 'device_subdevs_all:'..uuid, 0, -1)

local hasErrors = false
for i, addr in ipairs(subs) do
  local error = redis.call('hget', 'device_subdev:'..uuid..':'..addr, 'error_status')
  if error ~= '' and error ~= false then
    hasErrors = true
    break
  end
end

if not hasErrors then
  redis.call('lrem', 'devices_have_errors', 1, uuid)
end

return 'ok'
