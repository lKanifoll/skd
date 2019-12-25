--------------------------------------------------------------------------------
-- DELETE EVENT LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Deletes specified event. KEYS expected as strings
-- KEYS[1] - event UUID
-- ARGV[1] - event type
-- Returns nil if event does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local type = ARGV[1]
local key = type..'_event:'..uuid

redis.call('select', 2)
if redis.call('exists', key) == 0 then return nil end

redis.call('del', key)
redis.call('zrem', type, uuid)

redis.call('select', 5)
redis.call('lrem', 'commands_queue', 1, uuid)
redis.call('del', 'command:'..uuid, 'command:'..uuid..':receivers')

return 'ok'
