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
local slave1 = 'audit'
local slave2 = 'notification'
local mcount = tonumber(redis.call('zcount', 'access', '-inf', '+inf'))
local s1count = tonumber(redis.call('zcount', 'audit', '-inf', '+inf'))
local s2count = tonumber(redis.call('zcount', 'notification', '-inf', '+inf'))
local max = math.max(mcount, s1count, s2count)

if max == s1count then
  master = 'audit'
  slave1 = 'access'
  slave2 = 'notification'
elseif max == s2count then
  master = 'notification'
  slave1 = 'access'
  slave2 = 'audit'
end

-- Master
local events = redis.call('zpopmin', master, count)
if #events == 0 then return 0 end

local eventsCount = #events
local earliest = events[eventsCount]
for i = 1, eventsCount, 2 do
  redis.call('del', master..'_event:'..events[i])
end

-- Remove events from replication retry queue
-- local remCount = 1
-- if master == 'access' then remCount = 3 else remCount = 1 end
-- redis.call('select', 5)
-- for i = 1, eventsCount, 2 do
--   redis.call('lrem', 'commands_queue', remCount, events[i])
--   redis.call('del', 'command:'..events[i], 'command:'..events[i]..':receivers')
-- end
-- redis.call('select', 2)

deleted = deleted + eventsCount/2

-- Slave 1
events = redis.call('zrevrangebyscore', slave1, earliest, 0, 'LIMIT', 0, count)
for i, v in ipairs(events) do
  redis.call('zrem', slave1, v)
  redis.call('del', slave1..'_event:'..v)
end

-- Remove events from replication retry queue
-- if slave1 == 'access' then remCount = 3 else remCount = 1 end
-- redis.call('select', 5)
-- for i, v in ipairs(events) do
--   redis.call('lrem', 'commands_queue', remCount, v)
--   redis.call('del', 'command:'..v, 'command:'..v..':receivers')
-- end
-- redis.call('select', 2)

deleted = deleted + #events

-- Slave 2
events = redis.call('zrevrangebyscore', slave2, earliest, 0, 'LIMIT', 0, count)
for i, v in ipairs(events) do
  redis.call('zrem', slave2, v)
  redis.call('del', slave2..'_event:'..v)
end

-- Remove events from replication retry queue
-- if slave2 == 'access' then remCount = 3 else remCount = 1 end
-- redis.call('select', 5)
-- for i, v in ipairs(events) do
--   redis.call('lrem', 'commands_queue', remCount, v)
--   redis.call('del', 'command:'..v, 'command:'..v..':receivers')
-- end
-- redis.call('select', 2)
deleted = deleted + #events

if #events == count then
  return { deleted, slave1, slave2, earliest }
else
  return { deleted }
end
