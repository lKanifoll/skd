--------------------------------------------------------------------------------
-- DELETE USER DEFINED NOTIFICATION LUA REDIS EXTENSION                       --
--------------------------------------------------------------------------------
-- Deletes specified user notification. KEYS expected as strings
-- KEYS[1] - user notification UUID
-- Returns nil if user notification does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'user_notification:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

-- Detach old devices
redis.call('select', 0)
local oldSubs = redis.call('lrange', key..':subdevices', 0, -1)
redis.call('select', 1)
for i, v in ipairs(oldSubs) do
  local attached = redis.call('hget', 'device_subdev:'..v, 'notification')
  if attached == uuid then redis.call('hset', 'device_subdev:'..v, 'notification', '') end
end
redis.call('select', 0)

redis.call('del', key)
redis.call('del', key..':subdevices')
redis.call('lrem', 'user_notifications_all', 1, uuid)

return 'ok'
