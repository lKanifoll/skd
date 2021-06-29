--------------------------------------------------------------------------------
-- DELETE STAFF-BIO LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Deletes specified employee. All KEYS and ARGV are strings
-- KEYS[1] - employee UUID
-- Returns 'ok' or nil if employee does not exist
--------------------------------------------------------------------------------

local uuid = KEYS[1]

redis.call('select', 0)

redis.call('del', 'token:bio:'..uuid)

return 'ok'
