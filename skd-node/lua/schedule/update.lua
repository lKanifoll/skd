--------------------------------------------------------------------------------
-- UPDATE SCHEDULE LUA REDIS EXTENSION                                        --
--------------------------------------------------------------------------------
-- Update schedule parameters
-- KEYS[1] - schedule UUID
-- ARGV[1] - new parameters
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

if redis.call('exists', dataKey) == 0 then return nil end

local startYear = tonumber(redis.call('hget', dataKey, 'start_year'))

-- Delete old data
if startYear ~= nil then
  for i = startYear, startYear + 3 do
    redis.call('del', 'schedule:calendar:'..i..':'..uuid)
  end
end
redis.call('del', dataKey, 'schedule:int:'..uuid)

-- Write new data
local params = cjson.decode(ARGV[1])

-- Write intervals
for i, v in ipairs(params.intervals) do
  redis.call('rpush', 'schedule:int:'..uuid, v)
end
params.intervals = nil

-- Write calendars
params.start_year = params.calendars[1].year
for i, v in ipairs(params.calendars) do
  redis.call('hmset','schedule:calendar:'..v.year..':'..uuid, createArgs(v.calendar))
end
params.calendars = nil

redis.call('hmset', dataKey, createArgs(params))

return 'ok'
