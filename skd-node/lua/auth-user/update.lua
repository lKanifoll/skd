--------------------------------------------------------------------------------
-- UPDATE AUTHORIZATION USER LUA REDIS EXTENSION                              --
--------------------------------------------------------------------------------
-- Checks authorization user for existance and if it exists - creates new
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - user login
-- ARGV[1] - user data udpate as JSON string
-- ARGV[2] - replication flag ('r') to allow creation on update or nil
-- ARGV[3] - arbitration virctory flag ('false'-defeat, 'true'-victory)
-- Returns nil if user does not exist, 'ok' if operation succeeded,
-- '<error_description>' if employee with specified UUID does not exist
--------------------------------------------------------------------------------

local login = KEYS[1]
local key = 'auth_user:'..login

redis.call('select', 0)

local replica = ARGV[2] == 'r'
if not replica and redis.call('exists', key) == 0 then return nil end

local params = cjson.decode(ARGV[1])
local badUser = params.user ~= '' and redis.call('exists', 'staff:'..params.user) == 0
if not replica and badUser then
  return 'Employee with UUID '..params.user..' does not exist'
end

-- On replication, check which revision to take (our or new)
local rev_id = tonumber(redis.call('hget', key, 'rev_id'))
if rev_id == nil then rev_id = 0 end
if replica then
  if rev_id > params.rev_id then return nil end
  if rev_id == params.rev_id and ARGV[3] == 'true' then return nil end
else
  params.rev_id = rev_id + 1
end

if params.password == nil then
  params.password = redis.call('hget', key, 'password')
  params.salt = redis.call('hget', key, 'salt' )
end

-- Delete default user on adding user with admin privileges
if replica and params.role == 'admin' and redis.call('lrem', 'auth_users_all', 1, 'admin') == 1 then
  redis.call('del', 'auth_user:admin')
end

local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('hmset', key, unpack(args))

if replica then
  redis.call('lrem', 'auth_users_all', 1, login)
  redis.call('rpush', 'auth_users_all', login)
  redis.call('sort', 'auth_users_all', 'alpha', 'store', 'auth_users_all')
end

return 'ok'
