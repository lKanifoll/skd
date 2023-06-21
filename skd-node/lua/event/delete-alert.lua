--------------------------------------------------------------------------------
-- DELETE ALERT EVENT LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Deletes specified event. KEYS expected as strings
-- KEYS[1] - access point UUID
-- ARGV[1] - alert type
--------------------------------------------------------------------------------

local accessPointUuid = KEYS[1]
local alertType = KEYS[2]
local key = 'access_points_alerts:'..accessPointUuid

redis.call('select', 0)
redis.call('hdel', key, alertType)

if redis.call('exists', key) == 0 then
  redis.call('lrem', 'access_points_alerts_list', 1, accessPointUuid)
end

return 'ok'
