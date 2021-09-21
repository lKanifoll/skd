--------------------------------------------------------------------------------
-- UPDATE IMAGE LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Update access control plan image data. All KEYS and ARGV are strings
-- KEYS[1] - access control plan images UUID
-- KEYS[2] - revision id
-- ARGV[1] - new access control plan image path
-- ARGV[2] - new access control plan image hash
-- ARGV[3] - replication flag ('r') to allow creation on update or nil
-- ARGV[4] - arbitration victory flag ('false'-defeat, 'true'-victory)
-- Returns nil if image with uuid does not exist, old image file path if operation succeeded
--------------------------------------------------------------------------------
local uuid = KEYS[1]
local key = 'plan_image:'..uuid

redis.call('select', 0)

local replica = ARGV[3] == 'r'
if not replica and redis.call('exists', key) == 0 then return nil end

-- On replication, check which revision to take (our or new)
local new_rev_id = tonumber(KEYS[2])
local rev_id = tonumber(redis.call('hget', key, 'rev_id'))
if rev_id == false then rev_id = 0 end
if replica then
  if rev_id > new_rev_id then return nil end
  if rev_id == new_rev_id and ARGV[4] == 'true' then return nil end
else
  new_rev_id = rev_id + 1
end

redis.call('hdel', key, 'image_data')
if replica then
  redis.call('hmset', key, 'uuid', uuid, 'rev_id', new_rev_id, 'path', ARGV[1], 'hash', ARGV[2])
else
  redis.call('hmset', key, 'rev_id', new_rev_id, 'path', ARGV[1], 'hash', ARGV[2])
end

return 'ok'
