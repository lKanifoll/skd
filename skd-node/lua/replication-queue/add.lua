--------------------------------------------------------------------------------
-- CREATE REPLICATION QUEUE ENTRY LUA REDIS EXTENSION                         --
--------------------------------------------------------------------------------
-- Adds new replication command to queue
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - command UUID
-- KEYS[2] - data modify script path
-- ARGV[1] - timestamp
-- ARGV[2] - script keys array
-- ARGV[3] - script arguments array
-- Returns 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local script = KEYS[2]

redis.call('select', 4)

if redis.call('llen', 'vpn_members') == 0 then return 'ok' end

redis.call('rpush', 'commands_queue', uuid)
redis.call('hmset', 'command:'..uuid, 'req_id', uuid, 'script', script, 'timestamp', ARGV[1], 'keys', ARGV[2], 'args', ARGV[3])

local vpn = redis.call('lrange', 'vpn_members', 0, -1)
redis.call('rpush', 'command:'..uuid..':receivers', unpack(vpn))

return 'ok'
