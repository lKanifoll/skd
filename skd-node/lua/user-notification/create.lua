--------------------------------------------------------------------------------
-- CREATE USER DEFINED NOTIFICATION LUA REDIS EXTENSION                       --
--------------------------------------------------------------------------------
-- Checks user notification for existance and if it does not exist - creates new
-- KEYS[1] - user notification UUID
-- ARGV[1] - user notification data as JSON string
-- Returns nil if user notification already exists, 'ok' if operation succeeded,
-- 'error' and description in case of error
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'user_notification:'..uuid

redis.call('select', 0)
if redis.call('exists', key) == 1 then return nil end

-- Set parameters
local params = cjson.decode(ARGV[1])
params.rev_id = 0
local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('hmset', key, unpack(args))
redis.call('rpush', 'user_notifications_all', uuid)

return 'ok'
