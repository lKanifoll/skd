--------------------------------------------------------------------------------
-- DELETE USER DEFINED NOTIFICATION LUA REDIS EXTENSION                       --
--------------------------------------------------------------------------------
-- Deletes specified user notification. KEYS expected as strings
-- KEYS[1] - user notification UUID
-- Returns nil if user notification does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'user_notification:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

redis.call('del', key)
redis.call('lrem', 'user_notifications_all', 1, uuid)

return 'ok'
