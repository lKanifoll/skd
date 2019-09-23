--------------------------------------------------------------------------------
-- STAFF SEARCH RESULTS COUNTER LUA REDIS EXTENSION                           --
--------------------------------------------------------------------------------
-- Searches for staff by substring in surname and/or name and gives first page of found values
-- Expects all parameters as strings
-- Expects all parameters as strings
-- KEYS[1] - surname search query
-- KEYS[2] - name search query
-- KEYS[3] - id to start from
-- KEYS[4] - data analyzation chunk size
-- KEYS[5] - max search results count
-- Returns { <next_search_id>, <search_count>, <cursor_to_load_next_search_results_from>, {<found_elements>} }
--------------------------------------------------------------------------------

local surnameQuery = KEYS[1]
local nameQuery = KEYS[2]
local start = KEYS[3]
local chunkSize = tonumber(KEYS[3])
local maxSize = tonumber(KEYS[4])

local cursor = 0
local count = 0
local cursor = 0
local found = {}

local staff = redis.call('lrange', 'staff_all', start, start + chunkSize)
if #staff == 0 then return { 0 } end

local function checkSurnameOrName(surname, name)
  return string.find(surname, surnameQuery) ~= nil or string.find(name, surnameQuery) ~= nil
end

local function checkSurnameAndName(surname, name)
  return string.find(surname, surnameQuery) ~= nil and string.find(name, nameQuery) ~= nil
end

local checkFn
if nameQuery ~= '' and nameQuery ~= nil then checkFn = checkSurnameAndName else checkFn = checkSurnameOrName end

for i, v in ipairs(staff) do
  local e = redis.call('hmget', 'staff:'..v, 'surname', 'name')
  if checkFn(e[1], e[2]) then
    count = count + 1
    if #found < maxSize then
      table.insert(found, v)
      cursor = start + i
    end
  end
end -- for

local next = start + #staff

return { next, count, cursor, unpack(found) }
