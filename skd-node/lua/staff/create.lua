local uuid = KEYS[1]
local key = 'staff:'..uuid

if redis.call('exists', cardKey) == 1 then return nil end

local args = {}
for k, v in pairs(cjson.decode(ARGV[1])) do
  table.insert(args, k)
  table.insert(args, v)
end
redic.call('rpush', 'staff_all', uuid)
return redis.call('hmset', key, unpack(args))
