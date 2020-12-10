--------------------------------------------------------------------------------
-- DELETE LPR LUA REDIS EXTENSION                                       --
--------------------------------------------------------------------------------
-- KEYS[1] - lpr uuid
-- Returns nil if lpr does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'lpr:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

local oldController = redis.call('hget', key, 'controller')
redis.call('lrem', 'lpr_by_controller:'..oldController, 1, uuid)
redis.call('lrem', 'lpr_all', 1, uuid)
redis.call('del', key)

return 'ok'
