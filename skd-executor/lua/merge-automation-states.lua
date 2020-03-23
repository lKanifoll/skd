--------------------------------------------------------------------------------
-- MERGE AUTOMATION ACCESS POINTS CONTEXTS LUA REDIS EXTENSION                --
--------------------------------------------------------------------------------
-- Removes subdevice error status and device from error list if needed
-- KEYS[1] - automation UUID
-- Returns 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_points_automation_initial:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

local context = redis.call('hgetall', key)
local activeState = redis.call('hget', 'access_points_automation:'..uuid, 'access_points_state')

for k,v in pairs(context) do
  local state = redis.call('hget', 'access_point:'..k, 'state')
  if state ~= false and state ~= '' and state ~= activeState then
    redis.call('hset', key, k, state)
  end
end

return 'ok'
