--------------------------------------------------------------------------------
-- SAVE FOUND DEVICE TO MAIN DB LUA REDIS EXTENSION                           --
--------------------------------------------------------------------------------
-- Save device from found devices to main db
-- KEYS[1] - device address
-- ARGV[1] - device UUID
-- ARGV[2] - controller id
-- ARGV[3] - device create script sha
-- Returns 'ok' if operation succeeded
--------------------------------------------------------------------------------

local addr = KEYS[1]
local uuid = ARGV[1]
local key = 'found_device:'..key
local subsKey = 'found_device_subdevs:'..addr

redis.call('select', 3)

-- Device parameters
local params = {}
params.uuid = uuid
local data = redis.call('hgetall', key)
params.name = data
for i = 1, #data, 2 do
  params[data[i]] = data[i+1]
end

-- Subdevices parameters
local subs = {}
for i, sub in ipairs(redis.call('lrange', subsKey)) do
  local subKey = 'found_device_subdev:'..addr..':'..sub
  data = redis.call('hgetall', subKey)

  local subParams = {}
  for j = 1, #data, 2 do
    subParams[data[j]] = data[j+1]
  end
  subParams.name = subParams.type..' '..subParams.address
  subs[i] = subParams

  redis.call('del', subKey)
end

redis.call('del', key, subsKey)
redis.call('lrem', 'found_devices_all', 1, key)

-- Add new device to main db
redis.call('evalsha', ARGV[3], 1, ARGV[1], cjson.encode(params), cjson.encode(subs))

return 'ok'
