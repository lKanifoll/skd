--------------------------------------------------------------------------------
-- CREATE IMAGE LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Checks image for existence and if it does not exist - creates new
-- KEYS[1] - UUID
-- ARGV[1] - image path
-- ARGV[2] - image hash
-- Returns nil if any of properties already exists, 'ok' if operation succeeded
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'image:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 1 then return nil end
if (redis.call('exists', 'staff:'..uuid) == 0 and redis.call('exists', 'visitor:'..uuid) == 0)  then return { 'error', 'User '..uuid..' does not exist' } end

redis.call('hmset', key, 'uuid', uuid, 'rev_id', 0, 'path', ARGV[1], 'hash', ARGV[2])

return 'ok'
