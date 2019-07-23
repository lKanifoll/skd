--------------------------------------------------------------------------------
-- UPDATE CARD PARAMETERS LUA REDIS EXTENSION                                 --
--------------------------------------------------------------------------------
-- Recrods card parameters. All KEYS and ARGV are string values
-- KEYS[1] - card code
-- ARGV[1] - card parameters as JSON string
-- Returns result of redis hmset operation on card parameters
--------------------------------------------------------------------------------

local cardKey = 'card:'..KEYS[1]

redis.call('select', 0)

local args = {}
local params = cjson.decode(ARGV[1])
for k,v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end
return redis.call('hmset', cardKey, unpack(args))
