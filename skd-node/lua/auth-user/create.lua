--------------------------------------------------------------------------------
-- CREATE AUTHORIZATION USER LUA REDIS EXTENSION                              --
--------------------------------------------------------------------------------
-- Checks authorization user for existance and if it does not exist - creates new
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - user login
-- ARGV[1] - user data as JSON string
-- Returns nil if user already exists, 'ok' if operation succeeded
--------------------------------------------------------------------------------

local login = KEYS[1]
local key = 'auth_user:'..login

redis.call('select', 0)

if redis.call('exists', key) == 1 then return nil end
local params = cjson.decode(ARGV[1])

-- Delete default user on adding user with admin privileges
if params.role == 'admin' and redis.call('llen', 'auth_users_all') == 1 then
  local users = redis.call('lrange', 'auth_users_all', 0, 0)
  if users[1] == 'admin' then
    redis.call('del', 'auth_user:admin', 'auth_users_all')
  end
end

if params.user ~= '' and redis.call('exists', 'staff:'..params.user) == 1 then
  return 'Staff '..params.user..' does not exist'
end

local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('hmset', key, unpack(args))
redis.call('rpush', 'auth_users_all', login)

return 'ok'
