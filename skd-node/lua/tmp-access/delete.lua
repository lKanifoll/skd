--------------------------------------------------------------------------------
-- DELETE TEMPORARY ACCESS LUA REDIS EXTENSION                                  --
--------------------------------------------------------------------------------
-- Deletes specified temporary access. KEYS expected as strings
-- KEYS[1] - temporary access UUID
-- Returns nil if temporary access does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'tmp_access:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

local old = redis.call('hmget', key, 'user_uuid', 'date')

-- Remove indexes
redis.call('lrem', 'tmp_access_by_user:'..old[1], 1, uuid)
redis.call('lrem', 'tmp_access_by_date:'..old[2], 1, uuid)
redis.call('lrem', 'tmp_access_by_user_and_date:'..old[1]..':'..old[2], 1, uuid)
redis.call('zrem', 'tmp_access_by_ts', uuid)

redis.call('del', key, key..':points')
redis.call('lrem', 'tmp_access_all', 1, uuid)

return 'ok'
