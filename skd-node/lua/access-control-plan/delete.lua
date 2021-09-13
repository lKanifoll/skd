--------------------------------------------------------------------------------
-- DELETE ACCESS_CONTROL_PLAN LUA REDIS EXTENSION                                       --
--------------------------------------------------------------------------------
-- KEYS[1] - access_control_plan uuid
-- Returns nil if access_control_plan does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_control_plan:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

local oldController = redis.call('hget', key, 'controller')
redis.call('lrem', 'access_control_plan_all', 1, uuid)
redis.call('del', key)

return 'ok'
