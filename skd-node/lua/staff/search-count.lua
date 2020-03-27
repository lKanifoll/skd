--------------------------------------------------------------------------------
-- STAFF SEARCH RESULTS COUNTER LUA REDIS EXTENSION                           --
--------------------------------------------------------------------------------
-- Searches for staff by substring in surname and/or name and gives first page of found values
-- Expects all parameters as strings
-- KEYS[1] - surname search query
-- KEYS[2] - name search query
-- KEYS[3] - id to start from
-- KEYS[4] - data analyzation chunk size
-- KEYS[5] - max search results count
-- ARGV[1] - filter property name
-- ARGV[2] - filter property value
-- Returns { <next_search_id>, <search_count>, <cursor_to_load_next_search_results_from>, {<found_elements>} }
--------------------------------------------------------------------------------

local surnameQuery = KEYS[1]
local nameQuery = KEYS[2]
local start = KEYS[3]
local chunkSize = tonumber(KEYS[4])
local maxSize = tonumber(KEYS[5])
local filterProp = ARGV[1]
local filter = ARGV[2]

local count = 0
local cursor = 0
local found = {}

local staff = redis.call('lrange', 'staff_all', start, start + chunkSize)
if #staff == 0 then return { 0 } end

if surnameQuery == '' then
  surnameQuery = nameQuery
  nameQuery = ''
end

local function checkSurnameOrName(surname, name)
  return string.find(surname, surnameQuery, 1, true) ~= nil or string.find(name, surnameQuery, 1, true) ~= nil
end

local function checkSurnameAndName(surname, name)
  return string.find(surname, surnameQuery, 1, true) ~= nil and string.find(name, nameQuery, 1, true) ~= nil
end

local checkFn
if nameQuery ~= '' then checkFn = checkSurnameAndName else checkFn = checkSurnameOrName end

if filterProp ~= nil and surnameQuery ~= '' then
  for i, v in ipairs(staff) do
    local e = redis.call('hmget', 'staff:'..v, 'surname', 'name', filterProp)
    if e[3] == false then e[3] = '' end
    if checkFn(e[1], e[2]) and filter == e[3] then
      count = count + 1
      if count <= maxSize then
        table.insert(found, v)
        cursor = start + i
      end
    end
  end -- for
elseif filterProp ~= nil and surnameQuery == '' then
  for i, v in ipairs(staff) do
    local e = redis.call('hget', 'staff:'..v, filterProp)
    if e == false then e = '' end
    if filter == e then
      count = count + 1
      if count <= maxSize then
        table.insert(found, v)
        cursor = start + i
      end
    end
  end -- for
else
  for i, v in ipairs(staff) do
    local e = redis.call('hmget', 'staff:'..v, 'surname', 'name')
    if checkFn(e[1], e[2]) then
      count = count + 1
      if count <= maxSize then
        table.insert(found, v)
        cursor = start + i
      end
    end
  end -- for
end

local next = start + #staff

return { next, count, cursor, unpack(found) }
