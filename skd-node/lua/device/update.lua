--------------------------------------------------------------------------------
-- UPDATE DEVICE PARAMETERS LUA REDIS EXTENSION                               --
--------------------------------------------------------------------------------
-- Updates device parameters. All KEYS and ARGV are string values
-- KEYS[1] - device UUID
-- ARGV[1] - device parameters as JSON string
-- ARGV[2] - subdevices parameters array as JSON string
-- ARGV[3] - replication flag ('r') to allow creation on update or nil
-- ARGV[4] - arbitration victory flag ('false'-defeat, 'true'-victory)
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
local exists = redis.call('exists', key) == 1
if not replica and not exists then return nil end

local params = cjson.decode(ARGV[1])
-- On replication, check which revision to take (our or new)
local rev_id = tonumber(redis.call('hget', key, 'rev_id'))
if rev_id == false then rev_id = 0 end
if replica then
  if rev_id > params.rev_id then return nil end
  if rev_id == params.rev_id and ARGV[4] == 'true' then return nil end
else
  params.rev_id = rev_id + 1
end

redis.call('set', 'device_search:'..params.controller..':'..params.address, uuid)
redis.call('hmset', key, createArgs(params))

-- Write subdevices
local subdevs = cjson.decode(ARGV[2])
local listKey = 'device_subdevs_all:'..uuid
local subKey = 'device_subdev:'..uuid..':'
for i, v in ipairs(subdevs) do
  redis.call('lrem', listKey, 1, v.address)
  redis.call('rpush', listKey, v.address)

  -- Access point and notification attachment can't be set from here
  if exists then v.access_point = redis.call('hget', subKey..v.address, 'access_point')
  else v.access_point = '' end

  v.notification = redis.call('hget', subKey..v.address, 'notification')
  if v.notification == false then v.notification = '' end

  v.error_status = nil
  v.is_in_use = nil
  if v.control ~= nil then
      if v.control == true then
        v.control = 1
      else
        v.control = ''
      end
    end
  redis.call('hmset', subKey..v.address, createArgs(v))
end

if replica and not exists then
  -- Add to controller list
  local ctls = redis.call('lrange', 'devices_controllers', 0, -1)
  local found = false
  for i, v in ipairs(ctls) do
    if v == params.controller then found = true break end
  end
  if not found then redis.call('rpush', 'devices_controllers', params.controller) end

  redis.call('rpush', 'controller_devices:'..params.controller, uuid)
  redis.call('rpush', 'devices_all', uuid)
end

return 'ok'
