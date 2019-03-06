--------------------------------------------------------------------------------
-- DELETE ACCESS POINT LUA REDIS EXTENSION                                    --
--------------------------------------------------------------------------------
-- Deletes specified access point. KEYS expected as strings
-- KEYS[1] - access point UUID
-- ARGV[1] - attached devices JSON array
-- Returns nil if access point does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_point:'..uuid

if redis.call('exists', key) ~= 1 then return nil end

local devices = cjson.decode(ARGV[1])

-- Get readers
local reader = redis.call('hget', key, 'side_a_reader')
if reader ~= '' then table.insert(devices, reader) end
reader = redis.call('hget', key, 'side_b_reader')
if reader ~= '' then table.insert(devices, reader) end

-- Detach devices
redis.call('select', 1)
for i, v in ipairs(devices) do
  local id = 'device_subdev:'..v
  if redis.call('exists', id) == 1 and redis.call('hget', id, 'access_point') == uuid then
    redis.call('hset', id, 'access_point', uuid)
  end
end
redis.call('select', 0)

redis.call('del', key)
redis.call('lrem', 'access_points_all', 1, uuid)

-- Remove from access profiles
local profiles = redis.call('lrange', 'access_profiles_all', 0, -1)
for i, v in ipairs(profiles) do
  redis.call('hdel', 'access_profile_points:'..v, uuid)
end

return 'ok'
