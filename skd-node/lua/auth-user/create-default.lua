--------------------------------------------------------------------------------
-- CREATE DEFAULT AUTHORIZATION USER LUA REDIS EXTENSION                      --
--------------------------------------------------------------------------------
-- Creates default authorization user if there are no users exist
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - default user login
-- KEYS[2] - default user password
-- KEYS[3] - default user salt
-- KEYS[4] - default token life time
-- Returns nil if users list not empty, 'ok' if operation succeeded
--------------------------------------------------------------------------------

local login = KEYS[1]
local key = 'auth_user:'..login
local password = KEYS[2]

redis.call('select', 0)

if redis.call('llen', 'auth_users_all') ~= 0 then
  for i, v in ipairs(redis.call('lrange', 'auth_users_all', 0, -1)) do
    if redis.call('hget', 'auth_user:'..v, 'role') == 'admin' then return nil end
  end
end

redis.call('rpush', 'auth_users_all', login)
redis.call('hmset', key, 'login', login, 'password', password, 'user', '', 'role', 'admin', 'exp', KEYS[4], 'salt', KEYS[3], 'rev_id', 0)

return 'ok'
