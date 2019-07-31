--------------------------------------------------------------------------------
-- CREATE REPLICATION QUEUE ENTRY LUA REDIS EXTENSION                         --
--------------------------------------------------------------------------------
-- Adds new replication command to queue
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - event UUID to replicate
-- ARGV[1] - timestamp
-- ARGV[2] - event type
-- Returns 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]

redis.call('select', 4)

if redis.call('llen', 'vpn_members') == 0 then return 'ok' end
local vpn = redis.call('lrange', 'vpn_members', 0, -1)

redis.call('select', 5)

redis.call('rpush', 'commands_queue', uuid)
redis.call('hmset', 'command:'..uuid, 'ts', ARGV[1], 'type', ARGV[2])
redis.call('rpush', 'command:'..uuid..':receivers', unpack(vpn))

return 'ok'
