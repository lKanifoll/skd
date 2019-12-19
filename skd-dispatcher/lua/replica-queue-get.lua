--------------------------------------------------------------------------------
-- GET REPLICATION QUEUE ENTRY LUA REDIS EXTENSION                            --
--------------------------------------------------------------------------------
-- Reads replication event from queue
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - event UUID
-- Returns { <replicat_timestamp>, <event_type>, <receivers_array> <event_data_as_array> } or nil if event does
-- not exist
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'command:'..uuid
local receiversKey = key..':receivers'

redis.call('select', 5)

if redis.call('exists', key) == 0 then
  redis.call('del', receiversKey)
  redis.call('lrem', 'commands_queue', 1, uuid)
  return nil
end

local res = redis.call('hmget', key, 'ts', 'type')

if res[1] == false or res[2] == false then
  redis.call('del', receiversKey, key)
  redis.call('lrem', 'commands_queue', 1, uuid)
  return nil
end

redis.call('select', 2)
local event = redis.call('hgetall', res[2]..'_event:'..uuid)

redis.call('select', 5)
if #event == 0 then
  redis.call('del', receiversKey, key)
  redis.call('lrem', 'commands_queue', 1, uuid)
  return nil
end
local receivers = redis.call('lrange', receiversKey, 0, -1)

return { res[1], res[2], { unpack(receivers) }, { unpack(event) } }
