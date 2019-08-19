--------------------------------------------------------------------------------
-- UPDATE REPLICATION QUEUE ENTRY LUA REDIS EXTENSION                         --
--------------------------------------------------------------------------------
-- Remove responded controller from queue
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - event UUID
-- KEYS[2] - responded controller serial
-- Returns 'ok'
--------------------------------------------------------------------------------
local uuid = KEYS[1]
local receivers = 'command:'..uuid..':receivers'
local serial = KEYS[2]

redis.call('select', 5)

redis.call('lrem', receivers, 1, serial)

local left = redis.call('llen', receivers)
if left == 0 then
  redis.call('del', receivers, 'command:'..uuid)
  redis.call('lrem', 'commands_queue', 1, uuid)
end

return left
