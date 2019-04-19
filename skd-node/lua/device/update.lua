--------------------------------------------------------------------------------
-- UPDATE DEVICE PARAMETERS LUA REDIS EXTENSION                               --
--------------------------------------------------------------------------------
-- Updates device parameters. All KEYS and ARGV are string values
-- KEYS[1] - device UUID
-- ARGV[1] - device parameters as JSON string
-- ARGV[2] - subdevices parameters array as JSON string
-- Returns nil if device does not exist, 'ok' otherwise
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'device:'..uuid

redis.call('select', 1)

if redis.call('exists', key) == 0 then return nil end

local params = cjson.decode(ARGV[1])
redis.call('hset', key, 'name', params.name)

params = cjson.decode(ARGV[2])
params.vendor = redis.call('hget', key, 'vendor')
for i, v in ipairs(params) do
  redis.call('hset', 'device_subdev:'..uuid..':'..v.address, 'name', v.name)
end

return 'ok'
