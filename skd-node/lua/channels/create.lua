--------------------------------------------------------------------------------
--------------------------------------------------------------------------------
--------------------------------------------------------------------------------

local id = KEYS[1]
local key = 'channel:' .. id

redis.call('select', 0)

if redis.call('exists', key) == 1 then return nil end

local params = cjson.decode(ARGV[1])
params.rev_id = 0

local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('hmset', key, unpack(args))
redis.call('rpush', 'channels_all', id)

return 'ok'
