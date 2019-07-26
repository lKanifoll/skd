--------------------------------------------------------------------------------
-- UPDATE IMAGE LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Update image data. All KEYS and ARGV are strings
-- KEYS[1] - images UUID
-- ARGV[1] - new image data
-- ARGV[2] - replication flag ('r') to allow creation on update or nil
-- Returns nil if image with uuid does not exist, ok if operation succeeded
--------------------------------------------------------------------------------
local uuid = KEYS[1]
local key = 'image:'..uuid

redis.call('select', 0)

local replica = ARGV[2] == 'r'
if not replica and redis.call('exists', key) == 0 then return nil end

if replica then
  redis.call('hmset', key, 'uuid', uuid, 'image_data', ARGV[1])
else
  redis.call('hset', key, 'image_data', ARGV[1])
end

return 'ok'
