--------------------------------------------------------------------------------
-- CARDS SEARCH RESULTS COUNTER LUA REDIS EXTENSION                           --
--------------------------------------------------------------------------------
-- Searches for cards by substring in code and gives first page of found values
-- Expects all parameters as strings
-- KEYS[1] - search query
-- KEYS[2] - start id
-- KEYS[3] - data analyzation chunk size
-- KEYS[4] - max search results count
-- Returns { <next_search_id>, <search_count>, <cursor_to_load_next_search_results_from>, {<found_elements>} }
--------------------------------------------------------------------------------

local query = KEYS[1]
local start = KEYS[2]
local chunkSize = tonumber(KEYS[3])
local maxSize = tonumber(KEYS[4])

local cursor = 0
local count = 0
local cursor = 0
local found = {}

local cards = redis.call('lrange', 'cards_all', start, start + chunkSize)
if #cards == 0 then return { 0 } end

for i, v in ipairs(cards) do
  if string.find(v, query, 1, true) ~= nil then
    count = count + 1
    if count <= maxSize then
      table.insert(found, v)
      cursor = start + i
    end
  end
end -- for

local nextCard = start + #cards

return { nextCard, count, cursor, unpack(found) }
