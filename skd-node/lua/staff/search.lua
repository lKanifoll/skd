--------------------------------------------------------------------------------
-- STAFF SEARCH LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Searches for staff by SNS search
-- Expects all parameters as strings
-- KEYS[1] - surname search query
-- KEYS[2] - name search query
-- KEYS[3] - id to start from
-- KEYS[4] - data analyzation chunk size
-- KEYS[5] - max search results count
-- ARGV[1] - filter property name
-- ARGV[2] - filter property value
-- Returns { <search_cursor>, <uuid>, <uuid>, ... }
--------------------------------------------------------------------------------

local surnameQuery = KEYS[1]
local nameQuery = KEYS[2]
local start = tonumber(KEYS[3])
local chunkSize = tonumber(KEYS[4])
local maxSize = tonumber(KEYS[5])
local filterProp = ARGV[1]
local filter = ARGV[2]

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

local cursor = start
local foundSize = 0

if filterProp ~= nil and surnameQuery ~= '' then
  -- If filter specified add additional check
  for i, v in ipairs(staff) do
    local e = redis.call('hmget', 'staff:'..v, 'surname', 'name', filterProp)
    if e[3] == false then e[3] = '' end
    if checkFn(e[1], e[2]) and filter == e[3] then
      table.insert(found, v)
      foundSize = foundSize + 1

      if foundSize >= maxSize then
        cursor = cursor + i
        break
      end
    end
  end -- for
elseif filterProp ~= nil and surnameQuery == '' then
  -- No search parameters
  for i, v in ipairs(staff) do
    local e = redis.call('hget', 'staff:'..v, filterProp)
    if e == false then e = '' end
    if filter == e then
      table.insert(found, v)
      foundSize = foundSize + 1

      if foundSize >= maxSize then
        cursor = cursor + i
        break
      end
    end
  end -- for
else
  -- No filter to check
  for i, v in ipairs(staff) do
    local e = redis.call('hmget', 'staff:'..v, 'surname', 'name')
    if checkFn(e[1], e[2]) then
      table.insert(found, v)
      foundSize = foundSize + 1

      if foundSize >= maxSize then
        cursor = cursor + i
        break
      end
    end
  end -- for
end

if cursor == start then cursor = cursor + #staff end

if cursor >= redis.call('llen', 'staff_all') then cursor = 0 end

return { cursor, unpack(found) }
