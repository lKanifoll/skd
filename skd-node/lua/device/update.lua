--------------------------------------------------------------------------------
-- UPDATE DEVICE PARAMETERS LUA REDIS EXTENSION                               --
--------------------------------------------------------------------------------
-- Updates device parameters. All KEYS and ARGV are string values
-- KEYS[1] - device UUID
-- ARGV[1] - device parameters as JSON string
-- ARGV[2] - subdevices parameters array as JSON string
-- ARGV[3] - replication flag ('r') to allow creation on update or nil
-- Returns nil if device does not exist, 'ok' otherwise
--------------------------------------------------------------------------------

local function createArgs(tbl)
  local args = {}
  for k, v in pairs(tbl) do
    table.insert(args, k)
    table.insert(args, v)
  end
  return unpack(args)
end

local uuid = KEYS[1]
local key = 'device:'..uuid

redis.call('select', 1)
local replica = ARGV[3] == 'r'
if not replica and redis.call('exists', key) == 0 then return nil end

local params = cjson.decode(ARGV[1])
redis.call('set', 'device_search:'..params.controller..':'..params.address, uuid)
redis.call('hmset', key, createArgs(params))

-- Write subdevices
local subdevs = cjson.decode(ARGV[2])
local listKey = 'device_subdevs_all:'..uuid
local subKey = 'device_subdev:'..uuid..':'
for i, v in ipairs(subdevs) do
  redis.call('lrem', listKey, 1, v.address)
  redis.call('rpush', listKey, v.address)
  redis.call('hmset', subKey..v.address, createArgs(v))
end

if replica then
  redis.call('lrem', 'devices_all', 1, uuid)
  redis.call('rpush', 'devices_all', uuid)
end

return 'ok'
