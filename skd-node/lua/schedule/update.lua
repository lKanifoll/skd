--------------------------------------------------------------------------------
-- UPDATE SCHEDULE LUA REDIS EXTENSION                                        --
--------------------------------------------------------------------------------
-- Update schedule parameters
-- KEYS[1] - schedule UUID
-- ARGV[1] - new parameters
-- ARGV[2] - old start year
-- ARGV[3] - replication flag ('r') to allow creation on update or nil
-- ARGV[4] - arbitration virctory flag ('false'-defeat, 'true'-victory)
-- Returns nil if schedule does not exists, 'ok' if operation succeeded,
-- 'error' and description in case of error
--------------------------------------------------------------------------------

local function createArgs(tbl)
  local args = {}
  for k, v in pairs(tbl) do
    table.insert(args, k)
    table.insert(args, v)
  end
  return unpack(args)
end

local uuid = KEYS[1]
local dataKey = 'schedule:data:'..uuid

redis.call('select', 0)

local replica = ARGV[3] == 'r'
if not replica and redis.call('exists', dataKey) == 0 then return nil end

local params = cjson.decode(ARGV[1])

-- On replication, check which revision to take (our or new)
local rev_id = tonumber(redis.call('hget', dataKey, 'rev_id'))
if rev_id == nil then rev_id = 0 end
if replica then
  if rev_id > params.rev_id then return nil end
  if rev_id == params.rev_id and ARGV[5] == 'true' then return nil end
else
  params.rev_id = rev_id + 1
end

local startYear = tonumber(ARGV[2])
-- Delete old data
if startYear ~= nil then
  for i = startYear, startYear + 3 do
    redis.call('del', 'schedule:calendar:'..i..':'..uuid)
  end
end
redis.call('del', dataKey, 'schedule:int:0:'..uuid)
redis.call('del', dataKey, 'schedule:int:1:'..uuid)
redis.call('del', dataKey, 'schedule:int:2:'..uuid)
redis.call('del', dataKey, 'schedule:int:3:'..uuid)

-- Write new data --

-- Write access intervals
for k, v in pairs(params.access_intervals) do
  for i, int in ipairs(v) do
    redis.call('rpush', 'schedule:int:'..k..':'..uuid, int['from'])
    redis.call('rpush', 'schedule:int:'..k..':'..uuid, int['to'])
  end
end
params.access_intervals = nil

-- Write calendars
params.start_year = params.calendars[1].year
for i, v in ipairs(params.calendars) do
  redis.call('hmset','schedule:calendar:'..v.year..':'..uuid, createArgs(v.calendar))
end
params.calendars = nil

if replica then
  redis.call('lrem', 'schedules_all', 1, uuid)
  redis.call('rpush', 'schedules_all', uuid)
  redis.call('sort', 'schedules_all', 'alpha', 'store', 'schedules_all')
end

redis.call('hmset', dataKey, createArgs(params))

return 'ok'
