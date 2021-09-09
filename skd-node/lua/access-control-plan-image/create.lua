--------------------------------------------------------------------------------
-- CREATE ACCESS CONTROL PLAN IMAGE LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Checks access control plan image for existence and if it does not exist - creates new
-- KEYS[1] - UUID
-- ARGV[1] - access control plan image path
-- ARGV[2] - access control plan image hash
-- Returns nil if any of properties already exists, 'ok' if operation succeeded
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'plan_image:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 1 then return nil end
if redis.call('exists', 'access_control_plan:'..uuid) == 0 then return { 'error', 'Access control plan '..uuid..' does not exist' } end

redis.call('hmset', key, 'uuid', uuid, 'rev_id', 0, 'path', ARGV[1], 'hash', ARGV[2])

return 'ok'
