--------------------------------------------------------------------------------
-- DELETE APB EXPORT CONFIG LUA REDIS EXTENSION                               --
--------------------------------------------------------------------------------
-- Deletes specified export configuration. KEYS expected as strings
-- KEYS[1] - config UUID as string
-- KEYS[2] - config type (export or report)
-- Returns nil if config does not exist, otherwise two arrays:
--------------------------------------------------------------------------------

local type = KEYS[2]
local key = 'apb_'..type..'_config:'..KEYS[1]

redis.call('select', 1)

if redis.call('exists', key) == 0 then return nil end

redis.call('del', key)
redis.call('lrem', 'apb_'..type..'_configs_all', 1, KEYS[1])

return 'ok'
