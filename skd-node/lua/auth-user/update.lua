--------------------------------------------------------------------------------
-- UPDATE AUTHORIZATION USER LUA REDIS EXTENSION                              --
--------------------------------------------------------------------------------
-- Checks authorization user for existance and if it exists - creates new
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - user login
-- ARGV[1] - user data udpate as JSON string
-- Returns nil if user does not exist, 'ok' if operation succeeded,
-- '<error_description>' if employee with specified UUID does not exist
--------------------------------------------------------------------------------

local login = KEYS[1]
local key = 'auth_user:'..login

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

local params = cjson.decode(ARGV[1])
if params.user ~= '' and redis.call('exists', 'staff:'..params.user) == 0 then
  return 'Employee with UUID '..params.user..' does not exist'
end

if params.password == nil then
  params.password = redis.call('hget', key, 'password')
  params.salt = redis.call('hget', key, 'salt' )
end

local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('hmset', key, unpack(args))
return 'ok'
