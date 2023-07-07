--------------------------------------------------------------------------------
-- DELETE MODULE LUA REDIS EXTENSION                                          --
--------------------------------------------------------------------------------
-- Checks module for existence and if it does exist - deletes it
-- Expects access_point_type and id as string in KEYS[1] and KEYS[2] respectively
-- Returns nil if module does not exist, 'ok' on success
--------------------------------------------------------------------------------

local access_point_type = KEYS[1]
local id = KEYS[2]
local moduleKey = 'sdk_modules:'..access_point_type..':'..id

redis.call('select', 0)

if redis.call('exists', moduleKey) == 0 then return nil end

redis.call('lrem', 'sdk_modules_list_all', 0, moduleKey)
redis.call('lrem', 'sdk_modules_list:'..access_point_type, 0, moduleKey)
redis.call('del', moduleKey)

return 'ok'