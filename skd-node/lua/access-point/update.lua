--------------------------------------------------------------------------------
-- UPDATE ACCESS POINT LUA REDIS EXTENSION                                    --
--------------------------------------------------------------------------------
-- Update access point parameters
-- KEYS[1] - access point UUID
-- ARGV[1] - new parameters
-- ARGV[2] - attached devices array from update as JSON string
-- ARGV[3] - now attached devices array as JSON string
-- ARGV[4] - replication flag ('r') to allow creation on update or nil
-- ARGV[5] - arbitration victory flag ('false'-defeat, 'true'-victory)
-- Returns nil if access point does not exists, 'ok' if operation succeeded,
-- 'error' and description in case of error
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_point:'..uuid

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

local function getDevicesList()
  local type = redis.call('hget', key, 'type')
  local devices = {}
  if type == 'double' then
    devices = {
      redis.call('hget', key, 'side_a_reader'),
      redis.call('hget', key, 'side_b_reader'),
      redis.call('hget', key, 'lock'),
      redis.call('hget', key, 'open_sensor'),
      redis.call('hget', key, 'remote_button')
    }
  elseif type == 'single' then
    devices = {
      redis.call('hget', key, 'reader'),
      redis.call('hget', key, 'button'),
      redis.call('hget', key, 'lock'),
      redis.call('hget', key, 'open_sensor'),
      redis.call('hget', key, 'remote_button')
    }
  elseif type == 'turnstile' then
    devices = {
      redis.call('hget', key, 'side_a_reader'),
      redis.call('hget', key, 'side_b_reader'),
      redis.call('hget', key, 'side_a_lock'),
      redis.call('hget', key, 'side_b_lock'),
      redis.call('hget', key, 'side_a_open_sensor'),
      redis.call('hget', key, 'side_b_open_sensor'),
      redis.call('hget', key, 'side_a_remote_button'),
      redis.call('hget', key, 'side_b_remote_button')
    }
  elseif type == 'turnstile_with_card_box' then
    devices = {
      redis.call('hget', key, 'side_a_reader'),
      redis.call('hget', key, 'side_b_reader'),
      redis.call('hget', key, 'side_a_lock'),
      redis.call('hget', key, 'side_b_lock'),
      redis.call('hget', key, 'side_a_open_sensor'),
      redis.call('hget', key, 'side_b_open_sensor'),
      redis.call('hget', key, 'side_b_card_box_reader'),
      redis.call('hget', key, 'side_b_card_box_lock'),
      redis.call('hget', key, 'side_b_card_box_sensor'),
      redis.call('hget', key, 'side_a_remote_button'),
      redis.call('hget', key, 'side_b_remote_button')
    }
  elseif type == 'mantrap' then
    devices = {
      redis.call('hget', key, 'side_a_reader'),
      redis.call('hget', key, 'side_b_reader'),
      redis.call('hget', key, 'side_inner_reader'),
      redis.call('hget', key, 'side_a_lock'),
      redis.call('hget', key, 'side_b_lock'),
      redis.call('hget', key, 'side_a_open_sensor'),
      redis.call('hget', key, 'side_b_open_sensor'),
      redis.call('hget', key, 'side_inner_open_sensor'),
      redis.call('hget', key, 'side_b_card_box_reader'),
      redis.call('hget', key, 'side_b_card_box_lock'),
      redis.call('hget', key, 'side_b_card_box_sensor'),
      redis.call('hget', key, 'side_a_remote_button'),
      redis.call('hget', key, 'side_b_remote_button')
    }
  else
    devices = {
      redis.call('hget', key, 'side_a_reader'),
      redis.call('hget', key, 'side_b_reader'),
      redis.call('hget', key, 'up_lock'),
      redis.call('hget', key, 'down_lock'),
      redis.call('hget', key, 'side_a_sensor'),
      redis.call('hget', key, 'side_b_sensor'),
      redis.call('hget', key, 'remote_button')
    }
  end

  local ret = {}
  for i, v in ipairs(devices) do
    if v ~= '' then table.insert(ret, v) end
  end

  return ret
end

redis.call('select', 0)
local replica = ARGV[4] == 'r'
local exists = redis.call('exists', key) == 1
if not replica and not exists then return nil end

local params = cjson.decode(ARGV[1])
local newDevices = cjson.decode(ARGV[2])

-- On replication, check which revision to take (our or new)
local rev_id = tonumber(redis.call('hget', key, 'rev_id'))
if rev_id == false then rev_id = 0 end
if replica then
  if rev_id > params.rev_id then return nil end
  if rev_id == params.rev_id and ARGV[5] == 'true' then return nil end
else
  params.rev_id = rev_id + 1
end

-- Check subpplied new devices haven't been already attached to another access point
redis.call('select', 1)
for i, v in ipairs(newDevices) do
  local ret = checkDevice(v)
  if ret ~= 'ok' then return ret end
end

-- Detach old readers
local oldDevices
if replica then
  oldDevices = cjson.decode(ARGV[3])
else
  redis.call('select', 0)
  oldDevices = getDevicesList()
  redis.call('select', 1)
end

for i, v in ipairs(oldDevices) do
  if v ~= false and v ~= nil then
    local id = 'device_subdev:'..v
    if v ~= '' and redis.call('exists', id) == 1 and redis.call('hget', id, 'access_point') == uuid then
      redis.call('hset', id, 'access_point', '')
    end
  end
end

-- Attach new devices
for i, v in ipairs(newDevices) do
  if v ~= false and v ~= nil then redis.call('hset', 'device_subdev:'..v, 'access_point', uuid) end
end

redis.call('select', 0)

if params.type == 'barrier' then
  local old = redis.call('hmget', key, 'side_a_lpr', 'side_b_lpr')
  if params.side_a_lpr and params.side_a_lpr ~= old[1] then
    if old[1] then
      redis.call('del', 'access_point_by_lpr:'..old[1])
    end
    redis.call('set', 'access_point_by_lpr:'..params.side_a_lpr, uuid)
  end
  if params.side_b_lpr and params.side_b_lpr ~= old[2] then
    if old[2] then
      redis.call('del', 'access_point_by_lpr:'..old[2])
    end
    redis.call('set', 'access_point_by_lpr:'..params.side_b_lpr, uuid)
  end
end

local point_type = redis.call('hget', key, 'type')
if point_type == 'single' then
  local old_identification_method = redis.call('hget', key, 'identification_method')
  if old_identification_method == 'bio' then
    redis.call('del', 'access_point_by_biometry:'..redis.call('hget', key, 'reader'))
  end
  if params.identification_method == 'bio' then
    redis.call('set', 'access_point_by_biometry:'..params.reader, uuid)
  end
else
  local old_identification_method = redis.call('hmget', key, 'side_a_identification_method', 'side_b_identification_method')
  if old_identification_method[1] == 'bio' then
    redis.call('del', 'access_point_by_biometry:'..redis.call('hget', key, 'side_a_reader'))
  end
  if old_identification_method[2] == 'bio' then
    redis.call('del', 'access_point_by_biometry:'..redis.call('hget', key, 'side_b_reader'))
  end

  if params.side_a_identification_method == 'bio' then redis.call('set', 'access_point_by_biometry:'..params.side_a_reader, uuid) end
  if params.side_b_identification_method == 'bio' then redis.call('set', 'access_point_by_biometry:'..params.side_b_reader, uuid) end
end

local pin = redis.call('hget', key, 'pin_code')
redis.call('del', key)

-- Save pin code if present
if params.pin_code == '********' and pin and pin ~= nil then
  params.pin_code = pin
end

local args = {}
-- Handle boolean values
if params.side_a_apb ~= nil then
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
redis.call('hmset', key, unpack(args))

if replica and not exists then
  redis.call('rpush', 'access_points_all', uuid)
end

return 'ok'
