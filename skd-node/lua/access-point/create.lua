--------------------------------------------------------------------------------
-- CREATE ACCESS POINT LUA REDIS EXTENSION                                    --
--------------------------------------------------------------------------------
-- Checks access point for existance and if it does not exist - creates new
-- KEYS[1] - access point UUID
-- ARGV[1] - access point data as JSON string
-- Returns nil if access point already exists, 'ok' if operation succeeded,
-- 'error' and description in case of error
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_point:'..uuid

if redis.call('exists', key) ~= 0 then return nil end

local params = cjson.decode(ARGV[1])

local function checkDevice(device)
  local subId = 'device_subdev:'..device

  if redis.call('exists', subId) == 0 then
    return { 'error', 'Subdevice '..device..' does not exist!' }
  end

  local ap = redis.call('hget', subId, 'access_point')
  if ap ~= uuid and ap ~= '' then
    return { 'error', 'Subdevice '..device..' is already attached to '..ap..'!' }
  end

  return 'ok'
end

-- Check subpplied devices haven't been already attached to another access point
redis.call('select', 1)
for i, v in ipairs(params.devices) do
  local ret = checkDevice(v)
  if ret ~= 'ok' then return ret end
  params['subdevice:'..v] = v
end

-- Readers are devices too
if params.side_a_reader ~= '' then
  local ret = checkDevice(params.side_a_reader)
  if ret ~= 'ok' then return ret end
  redis.call('hset', 'device_subdev:'..params.side_a_reader, 'access_point', uuid)
end

if params.side_b_reader ~= '' then
  local ret = checkDevice(params.side_b_reader)
  if ret ~= 'ok' then return ret end
  redis.call('hset', 'device_subdev:'..params.side_b_reader, 'access_point', uuid)
end

-- Attach devices
for i, v in ipairs(params.devices) do
  redis.call('hset', 'device_subdev:'..v, 'access_point', uuid)
end

params.devices = nil
local args = {}

-- Handle boolean values
table.insert(args, 'side_a_apb')
if params.side_a_apb == true then table.insert(args, 1) else table.insert(args, '') end
table.insert(args, 'side_b_apb')
if params.side_b_apb == true then table.insert(args, 1) else table.insert(args, '') end
params.side_a_apb = nil
params.side_b_apb = nil

-- Form params array
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('select', 0)

redis.call('rpush', 'access_points_all', uuid)
redis.call('hmset', key, unpack(args))

return 'ok'
