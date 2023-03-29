--------------------------------------------------------------------------------
-- UPDATE ACCESS PROFILE LUA REDIS EXTENSION                                  --
--------------------------------------------------------------------------------
-- Update access profile parameters
-- KEYS[1] - access profile UUID
-- ARGV[1] - new parameters
-- ARGV[2] - new access points array as JSON string
-- ARGV[3] - new points floors array as JSON string
-- ARGV[4] - replication flag ('r') to allow creation on update or nil
-- ARGV[5] - arbitration victory flag ('false'-defeat, 'true'-victory)
-- Returns nil if access profile does not exists, 'ok' if operation succeeded,
-- 'error' and description in case of error
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_profile:'..uuid
local pointsKey = 'access_profile_points:'..uuid

redis.call('select', 0)

local replica = ARGV[4] == 'r'
local exists = redis.call('exists', key) == 1
if not replica and not exists then return nil end

local params = cjson.decode(ARGV[1])
-- On replication, check which revision to take (our or new)
local rev_id = tonumber(redis.call('hget', key, 'rev_id'))
if rev_id == false then rev_id = 0 end
if replica then
  if rev_id > params.rev_id then return nil end
  if rev_id == params.rev_id and ARGV[4] == 'true' then return nil end
else
  params.rev_id = rev_id + 1
end

local points = cjson.decode(ARGV[2])

-- Check new access points
local args = {}
for k, v in pairs(points) do
  if redis.call('exists', 'access_point:'..k) == 0 then
    return { 'error', 'Access point '..k..' does not exist' }
  end
  if v ~= '' and redis.call('exists', 'schedule:data:'..v) == 0 then
    return { 'error', 'Schedule '..v..' does not exist' }
  end

  table.insert(args, k)
  table.insert(args, v)
end

local points = redis.call('hgetall', pointsKey)
for i, v in ipairs(points) do
  redis.call('del', pointsKey..':floors:'..v)
end

local floors = cjson.decode(ARGV[3])
for pointUuid, floor in pairs(floors) do
    local args = {}
    for k, v in pairs(floor)do
      table.insert(args, k)
      table.insert(args, v)
    end

    if #args ~= 0 then
      redis.call('hmset', 'access_profile_points:'..uuid..':floors:'..pointUuid, unpack(args))
    end
end


-- Remove old access points
redis.call('del', pointsKey)

-- Add new access points
if #args ~= 0 then
  redis.call('hmset', pointsKey, unpack(args))
end

-- Set new parameters
args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('hmset', key, unpack(args))

if replica and not exists then
  redis.call('rpush', 'access_profiles_all', uuid)
end

return 'ok'
