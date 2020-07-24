--------------------------------------------------------------------------------
-- CREATE TEMPORARY ACCESS LUA REDIS EXTENSION                                --
--------------------------------------------------------------------------------
-- Checks temporary access for existance and if it does not exist - creates new
-- KEYS[1] - temporary access UUID
-- ARGV[1] - temporary access data as JSON string
-- Returns nil if temporary access already exists, 'ok' if operation succeeded,
-- 'error' and description in case of error
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'tmp_access:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 1 then return nil end

-- Set parameters
local params = cjson.decode(ARGV[1])
local points = params.access_points
params.access_points = nil

params.rev_id = 0
local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('hmset', key, unpack(args))
redis.call('rpush', 'tmp_access_all', uuid)

-- Write access points
for i, v in ipairs(points) do
  redis.call('rpush', key..':points', v)
end

-- Add user indexes
redis.call('rpush', 'tmp_access_by_user:'..params.user_uuid, uuid)
redis.call('rpush', 'tmp_access_by_date:'..params.date, uuid)
redis.call('rpush', 'tmp_access_by_user_and_date:'..params.user_uuid..':'..params.date, uuid)
redis.call('zadd', 'tmp_access_by_ts', params.exp, uuid)

return 'ok'
