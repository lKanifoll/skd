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
return redis.call('hmset', cardKey, unpack(args))
