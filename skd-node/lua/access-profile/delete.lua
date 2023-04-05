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

redis.call('del', key, 'access_profile_points:'..uuid)
redis.call('lrem', 'access_profiles_all', 1, uuid)

return 'ok'
