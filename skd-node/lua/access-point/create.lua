--------------------------------------------------------------------------------
-- CREATE ACCESS POINT LUA REDIS EXTENSION                                    --
--------------------------------------------------------------------------------
-- Checks access point for existence and if it does not exist - creates new
-- KEYS[1] - access point UUID
-- ARGV[1] - access point data as JSON string
-- ARGV[2] - access point devices list as JSON array
-- Returns nil if access point already exists, 'ok' if operation succeeded,
-- 'error' and description in case of error
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_point:'..uuid

redis.call('select', 0)

if redis.call('exists', key) ~= 0 then return nil end

local params = cjson.decode(ARGV[1])
params.rev_id = 0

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

local devices = cjson.decode(ARGV[2])

-- Check subpplied devices haven't been already attached to another access point
redis.call('select', 1)
for i, v in ipairs(devices) do
  local ret = checkDevice(v)
  if ret ~= 'ok' then return ret end
end

-- Attach devices
for i, v in ipairs(devices) do
  redis.call('hset', 'device_subdev:'..v, 'access_point', uuid)
end

local args = {}

-- Handle boolean values
if params.side_b_apb ~= nil then
  table.insert(args, 'side_a_apb')
  if params.side_a_apb == true then table.insert(args, 1) else table.insert(args, '') end
  params.side_a_apb = nil
end
if params.side_b_apb ~= nil then
  table.insert(args, 'side_b_apb')
  if params.side_b_apb == true then table.insert(args, 1) else table.insert(args, '') end
  params.side_b_apb = nil
end

-- Form params array
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('select', 0)

if params.type == 'barrier' then
  if params.side_a_lpr ~= nil then redis.call('set', 'access_point_by_lpr:'..params.side_a_lpr, uuid) end
  if params.side_b_lpr ~= nil and params.side_a_lpr ~= params.side_b_lpr then redis.call('set', 'access_point_by_lpr:'..params.side_b_lpr, uuid) end
end

if params.identification_method and params.identification_method == 'bio' then redis.call('set', 'access_point_by_biometry:'..params.reader, uuid) end
if params.side_a_identification_method and params.side_a_identification_method == 'bio' then redis.call('set', 'access_point_by_biometry:'..params.side_a_reader, uuid) end
if params.side_b_identification_method and params.side_b_identification_method == 'bio' then redis.call('set', 'access_point_by_biometry:'..params.side_b_reader, uuid) end

redis.call('rpush', 'access_points_all', uuid)
redis.call('hmset', key, unpack(args))

return 'ok'
