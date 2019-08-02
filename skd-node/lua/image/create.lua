--------------------------------------------------------------------------------
-- CREATE IMAGE LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Checks image for existance and if it does not exist - creates new
-- KEYS[1] - UUID
-- ARGV[1] - image data as base64 string
-- Returns nil if any of properties already exists, 'ok' if operation succeeded
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'image:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 1 then return nil end

redis.call('hmset', key, 'uuid', uuid, 'rev_id', 0, 'image_data', ARGV[1])

return 'ok'
