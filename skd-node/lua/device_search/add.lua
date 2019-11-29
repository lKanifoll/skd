--------------------------------------------------------------------------------
-- ADD DEVICE FOUND BY DEVICE SEARCH LUA REDIS EXTENSION                      --
--------------------------------------------------------------------------------
-- Adds newly found device
-- KEYS[1] - device address
-- ARGV[1] - device data as JSON string
-- ARGV[2] - subdevices as JSON array string
-- Returns 'ok' if operation succeeded
--------------------------------------------------------------------------------

local function makeArgs(tbl)
  local args = {}
  for k, v in pairs(tbl) do
    table.insert(args, k)
    table.insert(args, v)
  end
  return unpack(args)
end

local addr = KEYS[1]
local key = 'found_device:'..addr
local subsKey = 'found_device_subdevs:'..addr

redis.call('select', 3)

-- Remove old data if any
for i, v in ipairs(redis.call('lrange', subsKey, 0, -1)) do
  redis.call('del', 'found_device_subdev:'..addr..':'..v)
end
redis.call('del', key, subsKey)
redis.call('lrem', 'found_devices_all', 0, addr)

-- Add new data
local params = cjson.decode(ARGV[1])
local subdevices = params.subdevices
params.subdevices = nil
for i, v in ipairs(subdevices) do
  local subKey = 'found_device_subdev:'..addr..':'..v.address
  redis.call('hmset', subKey, makeArgs(v))
  redis.call('rpush', subsKey, v.address)
end
redis.call('rpush', 'found_devices_all', addr)
redis.call('hmset', key, makeArgs(params))

return 'ok'
