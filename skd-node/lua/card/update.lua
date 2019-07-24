--------------------------------------------------------------------------------
-- UPDATE CARD PARAMETERS LUA REDIS EXTENSION                                 --
--------------------------------------------------------------------------------
-- Recrods card parameters. All KEYS and ARGV are string values
-- KEYS[1] - card code
-- ARGV[1] - card parameters as JSON string
-- ARGV[2] - replication flag to create on update or nil
-- Returns result of redis hmset operation on card parameters
--------------------------------------------------------------------------------

local code = KEYS[1]
local cardKey = 'card:'..code

redis.call('select', 0)
local replica = ARGV[2] == 'r'
if not replica and redis.call('exists', cardKey) == 0 then return nil end

local args = {}
local params = cjson.decode(ARGV[1])
for k,v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

params.user_uuid = redis.call('hget', cardKey, 'user_uuid')

if replica then
  redis.call('lrem', 'cards_all', 1, code)
  redis.call('rpush', 'cards_all', code)
end

return redis.call('hmset', cardKey, unpack(args))
