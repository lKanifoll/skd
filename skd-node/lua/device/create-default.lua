--------------------------------------------------------------------------------
-- CREATE DEFAULT DEVICES LUA REDIS EXTENSION                                 --
--------------------------------------------------------------------------------
-- Create default controller on-board devices if they do not exist
-- KEYS[1] - default device uuid
-- KEYS[2] - controller serial
-- Returns nil if device already exists, 'ok' if operation succeeded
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
local serial = KEYS[2]

redis.call('select', 1)

if redis.call('exists', key) == 1 then return 'ok' end

local params = {
  uuid = uuid,
  name = serial..':STR-20IP /0',
  model = '',
  controller = serial,
  address = '/0',
  vendor = 'RUBEZH',
  access_point = '',
  rev_id = 0
}

redis.call('lpush', 'devices_all', uuid)
redis.call('set', 'device_search:'..serial..':'..'/0', uuid)
redis.call('hmset', key, createArgs(params))

local subdevs = {
  { name = 'ENCLOSURE', type = 'enclosure', address = '/enclosure', access_point = '', error_status = '' },
  { name = 'SENS 1', type = 'input', address = '/input/0', access_point = '', error_status = '' },
  { name = 'SENS 2', type = 'input', address = '/input/1', access_point = '', error_status = '' }
}

-- Write subdevices
for i, v in ipairs(subdevs) do
  redis.call('rpush', 'device_subdevs_all:'..uuid, v.address)
  redis.call('hmset', 'device_subdev:'..uuid..':'..v.address, createArgs(v))
end

return 'ok'
