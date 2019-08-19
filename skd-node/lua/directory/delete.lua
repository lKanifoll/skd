--------------------------------------------------------------------------------
-- DELETE DIRECTORY LUA REDIS EXTENSION                                       --
--------------------------------------------------------------------------------
-- Deletes specified directory with all it's subdevices. KEYS expected as strings
-- KEYS[1] - directory name
-- Returns nil if directory does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local name = KEYS[1]
local key = 'directory:'..name

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

redis.call('del', key, 'directory_values:'..name)
redis.call('lrem', 'directories_all', 1, name)

return 'ok'
