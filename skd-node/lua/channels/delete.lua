--------------------------------------------------------------------------------
--------------------------------------------------------------------------------
--------------------------------------------------------------------------------

local id = KEYS[1]
local key = 'channel:'..id

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

redis.call('del', key)
redis.call('lrem', 'channels_all', 1, id)

return 'ok'
