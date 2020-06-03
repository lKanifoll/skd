--------------------------------------------------------------------------------
-- CREATE APB EXPORT CONFIG LUA REDIS EXTENSION                               --
--------------------------------------------------------------------------------
-- Checks card for existance and if it does not exist - creates new
-- KEYS[1] - config UUID
-- KEYS[2] - config type (export or report)
-- ARGV[1] - config parameters as JSON string
-- Returns nil if configuration already exists, 'ok' on success
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local type = KEYS[2]
local key = 'apb_'..type..'_config:'..uuid

redis.call('select', 1)

if redis.call('exists', key) == 1 then return nil end

local params = cjson.decode(ARGV[1])
local args = {}

params.rev_id = 0
for k,v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('rpush', 'apb_'..type..'_configs_all', uuid)
redis.call('hmset', key, unpack(args))

return 'ok'
