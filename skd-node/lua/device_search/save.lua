--------------------------------------------------------------------------------
-- SAVE FOUND DEVICE TO MAIN DB LUA REDIS EXTENSION                           --
--------------------------------------------------------------------------------
-- Save device from found devices to main db
-- KEYS[1] - device address
-- KEYS[2] - device UUID
-- ARGV[1] - controller id
-- ARGV[2] - device user parameters
-- ARGV[3] - subdevices parameters
-- Returns {'ok', <current_device_baudrate>, <new_device_params>} if operation
-- succeeded and saving device parameters, null if device with specified address
-- does not exist and {<error_code>, <description>} if error occured
--------------------------------------------------------------------------------

local addr = KEYS[1]
local uuid = KEYS[2]
local key = 'found_device:'..addr
local subsKey = 'found_device_subdevs:'..addr

redis.call('select', 1)

-- Check address is unique among controller devices
if redis.call('exists', 'device_search:'..ARGV[1]..':'..addr) == 1 then
  return { 409, 'Device with address '..addr..' already added on controller '..ARGV[1] }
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
local oldBaudrate = params.baudrate
-- Set user defined properties
for k, v in pairs(cjson.decode(ARGV[2])) do
  params[k] = v
end
-- Replace old baudrate with new
if oldBaudrate ~= tostring(params.baudrate) then redis.call('hset', key, 'baudrate', params.baudrate) end

-- Subdevices parameters
local inputSubs = cjson.decode(ARGV[3])
local subdevs = {}
for i, sub in ipairs(redis.call('lrange', subsKey, 0, -1)) do
  local subKey = 'found_device_subdev:'..addr..':'..sub
  data = redis.call('hgetall', subKey)

  local subParams = { access_point = '' }
  for j = 1, #data, 2 do
    subParams[data[j]] = data[j+1]
  end

  local name = inputSubs[subParams.address]
  if name ~= nil then
    subParams.name = name
  else
    subParams.name = subParams.type..' '..subParams.address
  end

  subdevs[i] = subParams
end
params.subdevices = subdevs

return { 'ok', oldBaudrate, cjson.encode(params) }
