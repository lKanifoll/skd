--------------------------------------------------------------------------------
-- REMOVE SUBDEVICE NOTIFICATION LUA REDIS EXTENSION                          --
--------------------------------------------------------------------------------
-- Removes subdevice notification active state
-- KEYS[1] - device UUID
-- KEYS[2] - subdevice address
-- KEYS[3] - subdev new state
-- Returns 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local subAddr = KEYS[2]
local state = KEYS[3]

redis.call('select', 1)

redis.call('hset', 'device_subdev:'..uuid..':'..subAddr, 'state', state)

local subs = redis.call('lrange', 'device_subdevs_all:'..uuid, 0, -1)
local hasNotifications = false
for i, addr in ipairs(subs) do
  local key = 'device_subdev:'..uuid..':'..addr
  local notification = redis.call('hget', key, 'notification')
  if notification ~= '' and notification ~= false then
    redis.call('select', 0)
    local type = redis.call('hget', 'user_notification:'..notification, 'sensor_type')
    redis.call('select', 1)
    local state = redis.call('hget', key, 'state')
    local nc = type == 'NC' and state ~= '1'
    local no = type == 'NO' and state == '1'
    if nc or no then
      hasNotifications = true
      break
    end
  end -- notification
end

if not hasNotifications then
  redis.call('lrem', 'devices_have_notifications', 1, uuid)
end

return 'ok'
