--------------------------------------------------------------------------------
--------------------------------------------------------------------------------
--------------------------------------------------------------------------------

local key = 'channel:' .. KEYS[1]

redis.call('select', 0)

local params = cjson.decode(ARGV[1])

local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('del', key)
redis.call('hmset', key, unpack(args))

return 'ok'
