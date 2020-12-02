--------------------------------------------------------------------------------
-- CREATE BIOMETRY LUA REDIS EXTENSION                                       --
--------------------------------------------------------------------------------
-- Checks directory for existence and if it does not exist - creates new
-- KEYS[1] - biometry uuid
-- ARGV[1] - biometry data as JSON string
-- Returns nil if biometry already exists, 'ok' if operation succeeded
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'biometry:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 1 then return nil end

local params = cjson.decode(ARGV[1])

local args = {}
params.rev_id = 0
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('rpush', 'biometry_by_controller:'..params.controller, uuid)
redis.call('hmset', key, unpack(args))
redis.call('rpush', 'biometry_all', uuid)

return 'ok'
