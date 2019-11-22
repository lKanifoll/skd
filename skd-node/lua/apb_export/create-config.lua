--------------------------------------------------------------------------------
-- CREATE APB EXPORT CONFIG LUA REDIS EXTENSION                               --
--------------------------------------------------------------------------------
-- Checks card for existance and if it does not exist - creates new
-- Expects UUID as string in KEYS[1] and data as JSON
-- string in ARGV[1]
-- Returns nil if configuration already exists, 'ok' on success
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'apb_export_config:'..uuid

redis.call('select', 1)

if redis.call('exists', key) == 1 then return nil end

local params = cjson.decode(ARGV[1])
local args = {}

params.rev_id = 0
for k,v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('rpush', 'apb_export_configs_all', uuid)
redis.call('hmset', key, unpack(args))

return 'ok'
