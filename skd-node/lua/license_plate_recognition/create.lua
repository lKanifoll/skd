--------------------------------------------------------------------------------
-- CREATE LPR LUA REDIS EXTENSION                                       --
--------------------------------------------------------------------------------
-- Checks directory for existence and if it does not exist - creates new
-- KEYS[1] - lpr uuid
-- ARGV[1] - lpr data as JSON string
-- Returns nil if lpr already exists, 'ok' if operation succeeded
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'lpr:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 1 then return nil end

local params = cjson.decode(ARGV[1])

local args = {}
params.rev_id = 0
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('rpush', 'lpr_by_controller:'..params.controller, uuid)
redis.call('hmset', key, unpack(args))
redis.call('rpush', 'lpr_all', uuid)

return 'ok'
