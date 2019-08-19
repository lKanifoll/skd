--------------------------------------------------------------------------------
-- CREATE DEVICE LUA REDIS EXTENSION                                          --
--------------------------------------------------------------------------------
-- Checks device for existance and if it does not exist - creates new
-- KEYS[1] - device UUID
-- KEYS[2] - controller serial
-- ARGV[1] - device data as JSON string
-- Returns nil if device already exists, 'ok' if operation succeeded
--------------------------------------------------------------------------------

local function createArgs(tbl)
  local args = {}
  for k, v in pairs(tbl) do
    table.insert(args, k)
    table.insert(args, v)
  end
  return unpack(args)
end

local uuid = KEYS[1]
local key = 'device:'..uuid

redis.call('select', 1)

if redis.call('exists', key) ~= 0 then return nil end

local params = cjson.decode(ARGV[1])
params.controller = KEYS[2]
params.rev_id = 0
local subdevs = params.subdevices

redis.call('rpush', 'devices_all', uuid)
redis.call('sort', 'devices_all', 'alpha')

params.subdevices = nil
redis.call('set', 'device_search:'..KEYS[2]..':'..params.address, uuid)
redis.call('hmset', key, createArgs(params))

-- Write subdevices
for i, v in ipairs(subdevs) do
  redis.call('rpush', 'device_subdevs_all:'..uuid, v.address)
  redis.call('hmset', 'device_subdev:'..uuid..':'..v.address, createArgs(v))
end

return 'ok'
