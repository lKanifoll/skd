--------------------------------------------------------------------------------
-- UPDATE REPLICATION QUEUE ENTRY LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Remove responded controller from queue
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - command UUID
-- KEYS[2] - responded controller serial
-- Returns 'ok'
--------------------------------------------------------------------------------
local uuid = KEYS[1]
local key = 'command:'..uuid..':receivers'
local serial = KEYS[2]

redis.call('select', 4)

redis.call('lrem', key, 1, serial)

local left = redis.call('llen', key)
if left == 0 then
  redis.call('del', 'command:'..uuid, key)
  redis.call('lrem', 'commands_queue', 1, uuid)
end

return left
