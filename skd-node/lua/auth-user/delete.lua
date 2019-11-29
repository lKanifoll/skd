--------------------------------------------------------------------------------
-- DELETE AUTHORIZATION USER LUA REDIS EXTENSION                              --
--------------------------------------------------------------------------------
-- Checks authorization user for existance and if it exists - deletes it
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - user login
-- Returns nil if user already exists, 'ok' if operation succeeded
--------------------------------------------------------------------------------

local login = KEYS[1]
local key = 'auth_user:'..login

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

redis.call('lrem', 'auth_users_all', 1, login)
redis.call('del', key)

return 'ok'
