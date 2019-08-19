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
if params.role == 'admin' and redis.call('lrem', 'auth_users_all', 1, 'admin') == 1 then
  redis.call('del', 'auth_user:admin')
end

if params.user ~= '' and redis.call('exists', 'staff:'..params.user) == 1 then
  return 'Staff '..params.user..' does not exist'
end

params.rev_id = 0
local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('hmset', key, unpack(args))
redis.call('rpush', 'auth_users_all', login)
redis.call('sort', 'auth_users_all', 'alpha', 'store', 'auth_users_all')

return 'ok'
