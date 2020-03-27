--------------------------------------------------------------------------------
-- CARDS SEARCH LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Searches for cards by substring in code
-- Expects all parameters as strings
-- KEYS[1] - search query
-- KEYS[2] - id to start from
-- KEYS[3] - data analyzation chunk size
-- KEYS[4] - max search results count
-- Returns { <search_cursor>, <code>, <code>, ... }
--------------------------------------------------------------------------------

local query = KEYS[1]
local start = tonumber(KEYS[2])
local chunkSize = tonumber(KEYS[3])
local maxSize = tonumber(KEYS[4])

local found = {}
local foundSize = 0
local cards = redis.call('lrange', 'cards_all', start, start + chunkSize)

if #cards == 0 then return { 0, unpack(found) } end

local cursor = start
for i, v in ipairs(cards) do
  if string.find(v, query, 1, true) ~= nil then table.insert(found, v) foundSize = foundSize + 1 end
  if foundSize == maxSize then
    cursor = cursor + i
    break
  end
end
if cursor == start then cursor = cursor + #cards end

if cursor >= redis.call('llen', 'cards_all') then cursor = 0 end

return { cursor, unpack(found) }
