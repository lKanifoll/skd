--------------------------------------------------------------------------------
-- UPDATE IMAGE LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Update image data. All KEYS and ARGV are strings
-- KEYS[1] - images UUID
-- ARGV[1] - new image data
-- ARGV[2] - replication flag ('r') to allow creation on update or nil
-- Returns nil if image with uuid does not exist, ok if operation succeeded
--------------------------------------------------------------------------------

local key = 'image:'..KEYS[1]

redis.call('select', 0)

if ARGV[2] ~= 'r' and redis.call('exists', key) == 0 then return nil end

redis.call('hset', key, 'image_data', ARGV[1])

return 'ok'
