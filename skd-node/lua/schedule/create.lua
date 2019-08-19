--------------------------------------------------------------------------------
-- CREATE SCHEDULE LUA REDIS EXTENSION                                        --
--------------------------------------------------------------------------------
-- Checks schedule for existance and if it does not exist - creates new
-- KEYS[1] - schedule UUID
-- ARGV[1] - schedule data as JSON string
-- Returns nil if schedule already exists, 'ok' if operation succeeded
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

if redis.call('exists', dataKey) == 1 then return nil end

local params = cjson.decode(ARGV[1])
params.rev_id = 0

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

redis.call('hmset', dataKey, createArgs(params))
redis.call('rpush', 'schedules_all', uuid)
redis.call('sort', 'schedules_all', 'alpha', 'store', 'schedules_all')

return 'ok'
