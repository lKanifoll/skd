--------------------------------------------------------------------------------
-- DELETE ACCESS POINTS AUTOMATION LUA REDIS EXTENSION                        --
--------------------------------------------------------------------------------
-- Deletes specified AP automation. All KEYS and ARGV are strings
-- KEYS[1] - AP automation UUID
-- Returns 'ok' or nil if automation does not exist
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_points_automation:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

local sensor = redis.call('hget', key, 'sensor')
if sensor ~= false and sensor ~= '' then
  redis.call('lrem', 'access_points_automation_sensor:'..sensor, 1, uuid)
end
local code = redis.call('hget', key, 'code')
if code ~= false and code ~= '' then
  redis.call('lrem', 'access_points_automation_code:'..code, 1, uuid)
end

redis.call('del', key, 'access_points_automation_points:'..uuid, 'access_points_automation_initial:'..uuid, 'access_points_automation_time:'..uuid)
redis.call('lrem', 'access_points_automations_all', 1, uuid)

return 'ok'
