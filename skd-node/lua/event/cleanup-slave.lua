--------------------------------------------------------------------------------
-- CLEANUP EVENTS EARLIER THAN SPECIFIED TIME LUA REDIS EXTENSION       --
--------------------------------------------------------------------------------
-- Deletes specified amount of oldest events. KEYS expected as strings
-- KEYS[1] - events type
-- KEYS[2] - time to delete before
-- KEYS[3] - max delete count
-- Returns amount of deleted events
--------------------------------------------------------------------------------
local type = KEYS[1]
local time = KEYS[2]
local count = KEYS[3]

redis.call('select', 2)

local events = redis.call('zrevrangebyscore', type, time, 0, 'LIMIT', 0, count)
for i, v in ipairs(events) do
  redis.call('zrem', type, v)
  redis.call('del', type..'_event:'..v)
end

-- Remove events from replication retry queue
-- if type == 'access' then remCount = 3 else remCount = 1 end
-- redis.call('select', 5)
-- for i, v in ipairs(events) do
--   redis.call('lrem', 'commands_queue', 1, v)
--   redis.call('del', 'command:'..v, 'command:'..v..':receivers')
-- end

return #events
