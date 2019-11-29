--------------------------------------------------------------------------------
-- DELETE STAFF PROPERTY LUA REDIS EXTENSION                                       --
--------------------------------------------------------------------------------
-- Deletes specified property. KEYS expected as strings
-- KEYS[1] - property name
-- Returns nil if property does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local name = KEYS[1]
local key = 'staff_property:'..name

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

redis.call('lrem', 'staff_properties_all', 1, name)
redis.call('del', key)

return 'ok'
