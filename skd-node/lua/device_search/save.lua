--------------------------------------------------------------------------------
-- SAVE FOUND DEVICE TO MAIN DB LUA REDIS EXTENSION                           --
--------------------------------------------------------------------------------
-- Save device from found devices to main db
-- KEYS[1] - device address
-- KEYS[2] - device UUID
-- ARGV[1] - controller id
-- ARGV[2] - device user parameters
-- Returns 'ok' if operation succeeded, null if device with specified address
-- does not exist
--------------------------------------------------------------------------------

local addr = KEYS[1]
local uuid = KEYS[2]
local key = 'found_device:'..addr
local subsKey = 'found_device_subdevs:'..addr

redis.call('select', 1)

-- Check UUID is unique among devices
if redis.call('exists', 'device:'..uuid) == 1 then
  return { 409, 'Device '..uuid..' already exists' }
end

redis.call('select', 3)

if redis.call('exists', key) == 0 then return nil end

-- Device parameters
local params = { ['uuid'] = uuid }
local data = redis.call('hgetall', key)
for i = 1, #data, 2 do
  params[data[i]] = data[i+1]
end
params.timestamp = nil
-- Set user defined properties
for k, v in pairs(cjson.decode(ARGV[2])) do
  params[k] = v
end

-- Subdevices parameters
local subdevs = {}
for i, sub in ipairs(redis.call('lrange', subsKey, 0, -1)) do
  local subKey = 'found_device_subdev:'..addr..':'..sub
  data = redis.call('hgetall', subKey)

  local subParams = { access_point = '' }
  for j = 1, #data, 2 do
    subParams[data[j]] = data[j+1]
  end
  subParams.name = subParams.type..' '..subParams.address
  subdevs[i] = subParams

  redis.call('del', subKey)
end

redis.call('del', key, subsKey)
redis.call('lrem', 'found_devices_all', 1, key)

-------------------------------
-- Add new device to main db --
-------------------------------

key = 'device:'..uuid

redis.call('select', 1)

redis.call('rpush', 'devices_all', uuid)

local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('set', 'device_search:'..KEYS[2]..':'..params.address, uuid)
redis.call('hmset', key, unpack(args))

for i, v in ipairs(subdevs) do
  redis.call('rpush', 'device_subdevs_all:'..uuid, v.address)
  args = {}
  for k, v in pairs(v) do
    table.insert(args, k)
    table.insert(args, v)
  end
  redis.call('hmset', 'device_subdev:'..uuid..':'..v.address, unpack(args))
end

return 'ok'
