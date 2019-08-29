--------------------------------------------------------------------------------
-- CARDS SEARCH RESULTS COUNTER LUA REDIS EXTENSION                           --
--------------------------------------------------------------------------------
-- Searches for cards by substring in code
-- Expects all parameters as strings
-- KEYS[1] - search query
-- KEYS[2] - data analyzation chunk size
-- KEYS[3] - max search results count
-- Returns { <search_count>, <first_found_element_id> }
--------------------------------------------------------------------------------

local query = KEYS[1]
local chunkSize = tonumber(KEYS[2])
local maxSize = tonumber(KEYS[3])

local cursor = 0
local count = 0
local cursor = 0
local found = {}
local offset = 0

while true do
  local cards = redis.call('lrange', 'cards_all', cursor, cursor + chunkSize)
  if #cards == 0 then break end
  for i, v in ipairs(cards) do
    if string.find(v, query) ~= nil then
      count = count + 1
      if #found < maxSize then
        table.insert(found, v)
        cursor = offset + i
      end
    end
  end -- for
  offset = offset + #cards
end

if #found == count then cursor = 0 end

return { count, cursor, unpack(found) }
