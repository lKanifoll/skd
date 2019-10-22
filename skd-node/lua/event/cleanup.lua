--------------------------------------------------------------------------------
-- CLEANUP EVENTS LUA REDIS EXTENSION                                         --
--------------------------------------------------------------------------------
-- Deletes specified amount of oldest events. KEYS expected as strings
-- KEYS[1] - events count to delete
-- Returns amount of deleted events
--------------------------------------------------------------------------------

local count = tonumber(KEYS[1])

redis.call('select', 2)

local deleted = 0

local master = 'access'
local slave = 'audit'
if tonumber(redis.call('zcount', 'access', '-inf', '+inf')) < tonumber(redis.call('zcount', 'audit', '-inf', '+inf')) then
  master = 'audit'
  slave = 'access'
end

-- Master
local events = redis.call('zpopmin', master, count)
if #events == 0 then return 0 end

local eventsCount = #events
local earliest = events[eventsCount]
for i = 1, eventsCount, 2 do
  redis.call('del', master..'_event:'..events[i])
end
deleted = deleted + eventsCount/2

-- Slave
events = redis.call('zrevrangebyscore', slave, earliest, 0, 'LIMIT', 0, count)
for i, v in ipairs(events) do
  redis.call('zrem', slave, v)
  redis.call('del', slave..'_event:'..v)
end
deleted = deleted + #events

if #events == count then
  return { deleted, slave, earliest }
else
  return { deleted }
end
