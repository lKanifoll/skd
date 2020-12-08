--------------------------------------------------------------------------------
-- DELETE STAFF BIO LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Deletes specified employee. All KEYS and ARGV are strings
-- KEYS[1] - employee UUID
-- KEYS[2] - biometry UUID
-- Returns 'ok' or nil if employee does not exist
--------------------------------------------------------------------------------

local tokenKey = 'token:'..KEYS[1]..':'..KEYS[2]

redis.call('select', 0)

if redis.call('exists', tokenKey) == 0 then return nil end

redis.call('del', tokenKey)

return 'ok'
