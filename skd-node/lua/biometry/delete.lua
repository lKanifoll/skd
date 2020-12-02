--------------------------------------------------------------------------------
-- DELETE BIOMETRY LUA REDIS EXTENSION                                       --
--------------------------------------------------------------------------------
-- KEYS[1] - biometry uuid
-- Returns nil if biometry does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'biometry:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

local oldController = redis.call('hget', key, 'controller')
redis.call('lrem', 'biometry_by_controller:'..oldController, 1, uuid)
redis.call('lrem', 'biometry_all', 1, uuid)

return 'ok'
