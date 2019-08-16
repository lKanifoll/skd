--------------------------------------------------------------------------------
-- CLEANUP EVENTS LUA REDIS EXTENSION                                         --
--------------------------------------------------------------------------------
-- Deletes specified amount of oldest events. KEYS expected as strings
-- KEYS[1] - events count to delete
-- Returns amount of deleted events
--------------------------------------------------------------------------------

local count = tonumber(KEYS[1])

redis.call('select', 2)

local count = 0

-- Access events
local events = redis.call('zpopmin', 'access', count)
if #events == 0 then return 0 end

local earliest = events[#events-1]
for i = 1, #events, 2 do
  redis.call('del', 'access:'..v)
end
count = count + #events/2

-- Audit
-- events = redis.call('zpopmin', 'audit', count)
-- for i, v in ipairs(events) do
--   redis.call('del', 'audit:'..v)
-- end
-- count = count + #events/2

return count
