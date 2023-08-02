--------------------------------------------------------------------------------
-- DELETE ACCESS PROFILE LUA REDIS EXTENSION                                  --
--------------------------------------------------------------------------------
-- Deletes specified access profile. KEYS expected as strings
-- KEYS[1] - access profile UUID
-- Returns nil if access profile does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_profile:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

local pointsUuid = 'access_profile_points:'..uuid

local points = redis.call('hgetall', pointsUuid)
for i, v in ipairs(points) do
  redis.call('del', pointsUuid..':floors:'..v)
end

redis.call('del', key, pointsUuid)
redis.call('lrem', 'access_profiles_all', 1, uuid)
if redis.call('exists', 'access_profile_self:'..uuid) == 1 then
    redis.call('del', 'access_profile_self:'..uuid)
    redis.call('lrem', 'access_profile_self_all', uuid)
end

return 'ok'
