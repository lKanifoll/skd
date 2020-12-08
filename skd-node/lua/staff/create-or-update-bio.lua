--------------------------------------------------------------------------------
-- CREATE/UPDATE STAFF BIO LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Checks employee for existence and if it does not exist - creates new
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - employee UUID
-- KEYS[2] - biometry UUID
-- ARGV[1] - bio data as JSON string
-- 'error' and '<error description>' if some of supplied cards does not exist
--------------------------------------------------------------------------------

local tokenKey = 'token:'..KEYS[1]..':'..KEYS[2]

redis.call('select', 0)

local tokenParams = cjson.decode(ARGV[1])
tokenParams.rev_id = 0

local tokenArgs = {}
for k, v in pairs(tokenParams) do
  table.insert(tokenArgs, k)
  table.insert(tokenArgs, v)
end

redis.call('hmset', tokenKey, unpack(tokenArgs))

return 'ok'
