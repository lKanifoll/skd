--------------------------------------------------------------------------------
-- READ PAGE OF EVENTS LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Reads not more than specified amount of events (page size) occured in
-- specified time interval. KEYS expected as strings
-- KEYS[1] - event type
-- ARGV[1] - from timestamp
-- ARGV[2] - page size
-- ARGV[3] - cursor event UUID or nil
-- Returns {<found_events>..., <cursor>}
--------------------------------------------------------------------------------
local key = KEYS[1]
local from = tonumber(ARGV[1])
local pageSize = tonumber(ARGV[2])
local cursor = ARGV[3]

local rank = 0
if cursor ~= '' then rank = redis.call('zrevrank', key, cursor) end

if rank == false or rank == nil then return { '' } end

local events = redis.call('zrevrange', key, rank, rank + pageSize)
local eventsSize = #events
if eventsSize == 0 then return { '' } end

local pageEnd = eventsSize - 1
if eventsSize < pageSize + 1 then pageEnd = eventsSize end

while pageEnd ~= 0 do
  local score = tonumber(redis.call('zscore', key, events[pageEnd]))
  if score < from then
    events[pageEnd] = nil
    pageEnd = pageEnd - 1
  else
    break
  end
end

if pageEnd == 0 then return { '' } end

-- Last search results
if pageEnd < pageSize then
  events[pageEnd + 1] = ''
  return { unpack(events) }
end

return { unpack(events) }
