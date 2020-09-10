--------------------------------------------------------------------------------
-- CHECK REPLICATION QUEUE FOR ALREADY DELETED EVENTS                         --
--------------------------------------------------------------------------------
-- Find and removes from replication queue already deleted events
-- KEYS[1] - start index
-- KEYS[2] - end index
-- Returns { checked elements, removed elements }
--------------------------------------------------------------------------------

local start = tonumber(KEYS[1])
local stop = tonumber(KEYS[2])

redis.call('select', 5)

local events = redis.call('lrange', 'commands_queue', start, stop)
local removed = 0

redis.call('select', 2)
for i, v in ipairs(events) do
  if redis.call('exists', 'access_event:'..v, 'audit_event:'..v, 'notification_event:'..v) == 0 then
    redis.call('select', 5)
    redis.call('lrem', 'commands_queue', 1, v)
    redis.call('del', 'command:'..v, 'command:'..v..':receivers')
    redis.call('select', 2)

    removed = removed + 1
  end
end

return { #events, removed }
