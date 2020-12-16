--------------------------------------------------------------------------------
-- CREATE STAFF-BIO LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Checks employee for existence and if it does not exist - creates new
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - employee UUID
-- KEYS[2] - bio model
-- ARGV[1] - bio data as JSON string
-- 'error' and '<error description>' if some of supplied cards does not exist
--------------------------------------------------------------------------------

local tokenKey = 'token:'..KEYS[1]..':bio'

redis.call('select', 0)

if redis.call('exists', tokenKey) == 1 then return nil end

redis.call('hmset', tokenKey, KEYS[2], ARGV[1], 'rev_id', 0)

return 'ok'
