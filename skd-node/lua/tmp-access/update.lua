--------------------------------------------------------------------------------
-- UPDATE TEMPORARY ACCESS LUA REDIS EXTENSION                                --
--------------------------------------------------------------------------------
-- Update temporary access parameters
-- KEYS[1] - temporary access UUID
-- ARGV[1] - new parameters
-- ARGV[2] - replication flag ('r') to allow creation on update or nil
-- ARGV[3] - arbitration virctory flag ('false'-defeat, 'true'-victory)
-- Returns nil if temporary access does not exists, 'ok' if operation succeeded,
-- 'error' and description in case of error
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'tmp_access:'..uuid

redis.call('select', 0)

local replica = ARGV[2] == 'r'
local exists = redis.call('exists', key) == 1
if not replica and not exists then return nil end

local params = cjson.decode(ARGV[1])
-- On replication, check which revision to take (our or new)
local rev_id = tonumber(redis.call('hget', key, 'rev_id'))
if rev_id == false then rev_id = 0 end
if replica then
  if rev_id > params.rev_id then return nil end
  if rev_id == params.rev_id and ARGV[3] == 'true' then return nil end
else
  params.rev_id = rev_id + 1
end

local points = params.access_points
params.access_points = nil

local old = redis.call('hmget', key, 'user_uuid', 'date')

-- Set new parameters
local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('hmset', key, unpack(args))

-- Update indexes
if params.user_uuid ~= old[1] then
  redis.call('lrem', 'tmp_access_by_user:'..old[1], 1, uuid)
  redis.call('rpush', 'tmp_access_by_user:'..params.user_uuid, uuid)
end
if params.date ~= old[2] then
  redis.call('lrem', 'tmp_access_by_date:'..old[2], 1, uuid)
  redis.call('rpush', 'tmp_access_by_date:'..params.date, uuid)
  redis.call('zrem', 'tmp_access_by_ts', uuid)
  redis.call('zadd', 'tmp_access_by_ts', params.exp, uuid)
end
if params.date ~= old[2] and params.user_uuid ~= old[1] then
  redis.call('lrem', 'tmp_access_by_user_and_date:'..old[1]..':'..old[2], 1, uuid)
  redis.call('rpush', 'tmp_access_by_user_and_date:'..params.user_uuid..':'..params.date, uuid)
end

-- Update points list
redis.call('del', key..':points')
for i, v in ipairs(points) do
  redis.call('rpush', key..':points', v)
end

if replica and not exists then
  redis.call('rpush', 'tmp_access_all', uuid)
end

return 'ok'
