--------------------------------------------------------------------------------
-- UPDATE ACCESS POINT LUA REDIS EXTENSION                                    --
--------------------------------------------------------------------------------
-- Update access point parameters
-- KEYS[1] - access point UUID
-- ARGV[1] - new parameters
-- ARGV[2] - currently attached devices array as JSON string
-- Returns nil if access point does not exists, 'ok' if operation succeeded,
-- 'error' and description in case of error
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_point:'..uuid

if redis.call('exists', key) == 0 then return nil end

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

local params = cjson.decode(ARGV[1])
local devices = cjson.decode(ARGV[2])
local readers = redis.call('hmget', key, 'side_a_reader', 'side_b_reader')

-- Check subpplied new devices haven't been already attached to another access point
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
end

if params.side_b_reader ~= '' then
  local ret = checkDevice(params.side_b_reader)
  if ret ~= 'ok' then return ret end
end

-- Detach old readers
for i, v in ipairs(readers) do
  local id = 'device_subdev:'..v
  if v ~= '' and redis.call('exists', id) and redis.call('hget', id, 'access_point') == uuid then
    redis.call('hset', id, 'access_point', '')
  end
end
redis.call('hset', key, 'side_a_reader', '')
redis.call('hset', key, 'side_b_reader', '')

-- Detach old devices
local old = cjson.decode(ARGV[2])
for i, v in ipairs(old) do
  local id = 'device_subdev:'..v
  if redis.call('exists', id) == 1 and redis.call('hget', id, 'access_point') == uuid then
    redis.call('hset', id, 'access_point', '')
  end
end

-- Attach new devices
for i, v in ipairs(params.devices) do
  redis.call('hset', 'device_subdev:'..v, 'access_point', uuid)
end

if params.side_a_reader ~= '' then
  redis.call('hset', 'device_subdev:'..params.side_a_reader, 'access_point', uuid)
end

if params.side_b_reader ~= '' then
  redis.call('hset', 'device_subdev:'..params.side_b_reader, 'access_point', uuid)
end

redis.call('select', 0)

redis.call('del', key)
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
redis.call('hmset', key, unpack(args))

return 'ok'
