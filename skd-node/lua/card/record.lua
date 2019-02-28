local cardKey = 'card:'..KEYS[1]

local args = {}
local params = cjson.decode(ARGV[1])
for k,v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end
return redis.call('hmset', cardKey, unpack(args))
