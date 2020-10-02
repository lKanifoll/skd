--------------------------------------------------------------------------------
-- UPDATE ACCESS POINTS AUTOMATION LUA REDIS EXTENSION                        --
--------------------------------------------------------------------------------
-- Checks AP automation for existence and updates it
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - automation UUID
-- ARGV[1] - automation new data as JSON string
-- ARGV[2] - replication flag ('r') to allow creation on update or nil
-- ARGV[3] - arbitration virctory flag ('false'-defeat, 'true'-victory)
-- Returns nil if automation already exists, 'ok' if operation succeeded,
-- 'error' and '<error description>' in case of error
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_points_automation:'..uuid

redis.call('select', 0)

local replica = ARGV[2] == 'r'
local exists = redis.call('exists', key) == 1
if not replica and not exists then
  return nil
end

local params = cjson.decode(ARGV[1])
local points = params.access_points
params.access_points = nil

-- On replication, check which revision to take (our or new)
local rev_id = tonumber(redis.call('hget', key, 'rev_id'))
if rev_id == false or rev_id == nil then rev_id = 0 end
if replica then
  if rev_id > params.rev_id then return nil end
  if rev_id == params.rev_id and ARGV[5] == 'true' then return nil end
else
  params.rev_id = rev_id + 1
end

-- Clear old sensor
local sensor = redis.call('hget', key, 'sensor')
if sensor ~= false and sensor ~= '' and sensor ~= params.sensor then
  redis.call('lrem', 'access_points_automation_sensor:'..sensor, 1, uuid)
end
local code = redis.call('hget', key, 'code')
if code ~= false and code ~= '' and code ~= params.code then
  redis.call('lrem', 'access_points_automation_code:'..code, 1, uuid)
end
-- Clear access points list
redis.call('del', 'access_points_automation_points:'..uuid)

if params.return_to_initial_state ~= nil then
  params.return_to_inital_state = nil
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


-- Set new parameters
local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('del', key, 'access_points_automation_initial:'..uuid, 'access_points_automation_time:'..uuid)
redis.call('hmset', key, unpack(args))
if #points > 0 then
  redis.call('rpush', 'access_points_automation_points:'..uuid, unpack(points))
end
if replica and not exists then
  redis.call('rpush', 'access_points_automations_all', uuid)
end

if params.sensor ~= nil and params.sensor ~= '' and sensor ~= params.sensor then
  redis.call('rpush', 'access_points_automation_sensor:'..params.sensor, uuid)
end
if params.code ~= nil and params.code ~= '' and code ~= params.code then
  redis.call('rpush', 'access_points_automation_code:'..params.code, uuid)
end

return 'ok'
