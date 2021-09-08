--------------------------------------------------------------------------------
-- CREATE DEVICE LUA REDIS EXTENSION                                          --
--------------------------------------------------------------------------------
-- Checks device for existence and if it does not exist - creates new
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
local controller = KEYS[2]
local key = 'device:'..uuid

redis.call('select', 1)

if redis.call('exists', key) ~= 0 then return nil end

local params = cjson.decode(ARGV[1])
params.controller = controller
params.rev_id = 0
local subdevs = params.subdevices

redis.call('rpush', 'devices_all', uuid)

-- Add to controller list
local ctls = redis.call('lrange', 'devices_controllers', 0, -1)
local found = false
for i, v in ipairs(ctls) do
  if v == controller then found = true break end
end
if not found then redis.call('rpush', 'devices_controllers', controller) end

redis.call('rpush', 'controller_devices:'..controller, uuid)

params.subdevices = nil
redis.call('set', 'device_search:'..controller..':'..params.address, uuid)
redis.call('hmset', key, createArgs(params))

-- Write subdevices
for i, v in ipairs(subdevs) do
  redis.call('rpush', 'device_subdevs_all:'..uuid, v.address)
  v.error_status = nil
  v.is_in_use = nil
  if v.control ~= nil then
    if v.control == true then
      v.control = 1
    else
      v.control = ''
    end
  end
  if v.access_point ~= nil and v.access_point ~= '' then
    -- Access point must be exist
    redis.call('select', 0)
    if redis.call('exists', 'access_point:'..v.access_point) == 0 then
      v.access_point = ''
    end
    redis.call('select', 1)
  end
  redis.call('hmset', 'device_subdev:'..uuid..':'..v.address, createArgs(v))
end

return 'ok'
