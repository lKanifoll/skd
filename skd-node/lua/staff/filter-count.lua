-------------------------------------------------------------------------------
-- STAFF FILTER RESULTS COUNTER LUA REDIS EXTENSION                           --
--------------------------------------------------------------------------------
-- Searches for staff by substring in surname and/or name and gives first page
-- of filtered values
-- Expects all parameters as strings
-- KEYS[1] - filter property name
-- KEYS[2] - filter value
-- KEYS[3] - id to start from
-- KEYS[4] - data analyzation chunk size
-- KEYS[5] - max search results count
-- Returns { <next_search_id>, <search_count>, <cursor_to_load_next_search_results_from>, {<found_elements>} }
--------------------------------------------------------------------------------

local prop = KYES[1]
local filter = KEYS[2]
local start = KEYS[3]
local chunkSize = tonumber(KEYS[4])
local maxSize = tonumber(KEYS[5])

local count = 0
local cursor = 0
local filtered = {}

local staff = redis.call('lrange', 'staff_all', start, start + chunkSize)
if #staff == 0 then return { 0 } end

for i, v in ipairs(staff) do
  if filter == redis.call('hget', 'staff:'..v, prop) then
    count = count + 1
    if #filtered < maxSize then
      table.insert(filtered, v)
      cursor = start + i
    end
  end
end -- for

local next = start + #staff
return { next, count, cursor, unpack(found) }
