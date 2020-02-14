--------------------------------------------------------------------------------
-- DELETE IMAGE LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Deletes specified image. All KEYS and ARGV are strings
-- KEYS[1] - employee UUID
-- Returns 'ok' or nil if image does not exist
--------------------------------------------------------------------------------

local key = 'image:'..KEYS[1]

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end
redis.call('del', key)

return 'ok'
