--------------------------------------------------------------------------------
-- DELETE SCHEDULE LUA REDIS EXTENSION                                        --
--------------------------------------------------------------------------------
-- Deletes specified schedule. KEYS expected as strings
-- KEYS[1] - schedule UUID
-- ARGV[1] - start year
-- Returns nil if schedule does not exist, otherwise 'ok'
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local dataKey = 'schedule:data:'..uuid

redis.call('select', 0)

if redis.call('exists', dataKey) == 0 then return nil end

-- Delete calendars
local startYear = tonumber(redis.call('hget', dataKey, 'start_year'))
if startYear ~= nil then
  for i = startYear, startYear + 3 do
    redis.call('del', 'schedule:calendar:'..i..':'..uuid)
  end
end

local numInts = redis.call('hget', dataKey, 'num_intervals')
if numInts == '' or numInts == nil or numInts == false then
  numInts = 4
else
  numInts = tonumber(numInts)
end

redis.call('del', dataKey)
for i = 0, numInts - 1 do
  redis.call('del', 'schedule:int:'..i..':'..uuid)
end
redis.call('lrem', 'schedules_all', 1, uuid)

-- Remove from access profiles
local profiles = redis.call('lrange', 'access_profiles_all', 0, -1)
for i, v in ipairs(profiles) do
  local id = 'access_profile_points:'..v
  local points = redis.call('hgetall', id)
  for k, v in pairs(points) do
    if v == uuid then redis.call('hdel', id, k) end
  end
end

return 'ok'
