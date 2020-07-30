--------------------------------------------------------------------------------
-- CREATE ACCESS POINTS AUTOMATION LUA REDIS EXTENSION                        --
--------------------------------------------------------------------------------
-- Checks AP automation for existance and if it does not exist - creates new
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - automation UUID
-- ARGV[1] - automation data as JSON string
-- Returns nil if automation already exists, 'ok' if operation succeeded,
-- 'error' and '<error description>' in case of error
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_points_automation:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 1 then return nil end

local params = cjson.decode(ARGV[1])
local points = params.access_points

params.access_points = nil
params.rev_id = 0

if params.return_to_initial_state ~= nil then
  if params.return_to_initial_state == true then
    params.return_to_initial_state = '1'
  else
    params.return_to_initial_state = '0'
  end
end

if params.sensor_line_control ~= nil then
  if params.sensor_line_control == true then
    params.sensor_line_control = '1'
  else
    params.sensor_line_control = nil
  end
end

local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('rpush', 'access_points_automations_all', uuid)
redis.call('hmset', key, unpack(args))
if points ~= nil and #points > 0 then
  redis.call('rpush', 'access_points_automation_points:'..uuid, unpack(points))
end
if params.sensor ~= nil and params.sensor ~= '' then
  redis.call('rpush', 'access_points_automation_sensor:'..params.sensor, uuid)
end
if params.code ~= nil and params.code ~= '' then
  redis.call('rpush', 'access_points_automation_code:'..params.code, uuid)
end

return 'ok'
