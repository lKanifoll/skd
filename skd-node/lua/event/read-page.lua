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
local key = KEYS[1]..'_event'
local from = tonumber(ARGV[1])
local pageSize = tonumber(ARGV[2])
local cursor = ARGV[3]

local rank = 0
if cursor ~= nil then rank = redis.call('zrevrank', key, cursor) end
local events = redis.call('zrevrange', key, rank, rank + pageSize)
if #events == 0 then return { nil } end

local pageEnd = #events - 1
while pageEnd ~= 0 do
  local score = redis.call('zscore', key, events[pageEnd])
  if score < from then pageEnd = pageEnd - 1 else break end
end

if pageEnd == 0 then return { nil } end

-- Last search results
if #events < pageSize + 1 then return { unpack(events), nil } end

return unpack(events)
