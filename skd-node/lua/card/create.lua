--------------------------------------------------------------------------------
-- CREATE CARD LUA REDIS EXTENSION                                            --
--------------------------------------------------------------------------------
-- Checks card for existance and if it does not exist - creates new
-- Expects card code as string in KEYS[1] and card data as JSON
-- string in ARGV[1]
-- Returns nil if card already exists, 'ok' if operation succeeded
--------------------------------------------------------------------------------
local code = KEYS[1]
local cardKey = 'card:'..code
if redis.call('exists', cardKey) == 1 then return nil end

local args = {}
local params = cjson.decode(ARGV[1])
for k,v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('rpush', 'cards_all', code)
redis.call('hmset', cardKey, unpack(args))
return 'ok'
