--------------------------------------------------------------------------------
-- DELETE ACCESS POINT LUA REDIS EXTENSION                                    --
--------------------------------------------------------------------------------
-- Deletes specified access point. KEYS expected as strings
-- KEYS[1] - access point UUID
-- ARGV[1] - device list
-- Returns nil if access point does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_point:'..uuid

redis.call('select', 0)

if redis.call('exists', key) ~= 1 then return nil end

if redis.call('exists', 'access_point_self:'..uuid) == 1 then return 'Self point can not be deleted' end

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
  elseif type == 'lift' then
    devices = {
      redis.call('hget', key, 'reader'),
      redis.call('hget', key, 'access_confirmed_relay'),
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
      redis.call('hget', key, 'side_b_remote_button'),
      redis.call('hget', key, 'inside_remote_button')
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
      redis.call('hget', key, 'side_b_remote_button'),
      redis.call('hget', key, 'inside_remote_button')
    }
  elseif type == 'mantrap' then
    devices = {
      redis.call('hget', key, 'side_a_reader'),
      redis.call('hget', key, 'side_b_reader'),
      redis.call('hget', key, 'side_inner_reader'),
      redis.call('hget', key, 'access_confirmed_relay'),
      redis.call('hget', key, 'side_a_lock'),
      redis.call('hget', key, 'side_b_lock'),
      redis.call('hget', key, 'side_a_open_sensor'),
      redis.call('hget', key, 'side_b_open_sensor'),
      redis.call('hget', key, 'side_inner_open_sensor'),
      redis.call('hget', key, 'busy_indication_relay'),
      redis.call('hget', key, 'side_b_card_box_reader'),
      redis.call('hget', key, 'side_b_card_box_lock'),
      redis.call('hget', key, 'side_b_card_box_sensor'),
      redis.call('hget', key, 'side_a_remote_button'),
      redis.call('hget', key, 'side_b_remote_button'),
      redis.call('hget', key, 'inside_remote_button')
    }
  else
    devices = {
      redis.call('hget', key, 'side_a_reader'),
      redis.call('hget', key, 'side_b_reader'),
      redis.call('hget', key, 'up_lock'),
      redis.call('hget', key, 'down_lock'),
      redis.call('hget', key, 'side_a_sensor'),
      redis.call('hget', key, 'side_b_sensor'),
      redis.call('hget', key, 'remote_button'),
      redis.call('hget', key, 'inside_remote_button'),
      redis.call('hget', key, 'deny_remote_button')
    }
  end

  local ret = {}
  for i, v in ipairs(devices) do
    if v ~= '' then table.insert(ret, v) end
  end

  return ret
end

-- Получение типа точки для исключение по лифту
redis.call('select', 0)
local pointType = redis.call('hget', key, 'type')
--

-- Detach devices
-- Исключение для лифта, потому что у него динамическое добавление устройств, котороые мы храним в floors
local devices = getDevicesList()
if pointType == 'lift' then
  devices = cjson.decode(ARGV[1])
end

redis.call('select', 1)
for i, v in ipairs(devices) do
  if v ~= false and v ~= nil then
    local id = 'device_subdev:'..v
    if redis.call('exists', id) == 1 and redis.call('hget', id, 'access_point') == uuid then
      redis.call('hset', id, 'access_point', '')
    end
  end
end
redis.call('select', 0)

local point_type = redis.call('hget', key, 'type')
if point_type == 'barrier' then
  local old = redis.call('hmget', key, 'side_a_lpr', 'side_b_lpr')
  if old[1] then
    redis.call('del', 'access_point_by_lpr:'..old[1])
  end
  if old[2] then
    redis.call('del', 'access_point_by_lpr:'..old[2])
  end
end

redis.call('del', key)
redis.call('lrem', 'access_points_all', 1, uuid)

-- Remove from access profiles
local profiles = redis.call('lrange', 'access_profiles_all', 0, -1)
for i, v in ipairs(profiles) do
  redis.call('hdel', 'access_profile_points:'..v, uuid)
  redis.call('del', 'access_profile_points:'..v..':floors:'..uuid)
end

return 'ok'
