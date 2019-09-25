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

local function checkSurnameOrName(surname, name)
  return string.find(surname, surnameQuery) ~= nil or string.find(name, surnameQuery) ~= nil
end

local function checkSurnameAndName(surname, name)
  return string.find(surname, surnameQuery) ~= nil and string.find(name, nameQuery) ~= nil
end

local checkFn
if nameQuery ~= '' and nameQuery ~= nil then checkFn = checkSurnameAndName else checkFn = checkSurnameOrName end

local cursor = start
local foundSize = 0

if filterProp ~= nil then
  -- If filter specified add additional check
  for i, v in ipairs(staff) do
    local e = redis.call('hmget', 'staff:'..v, 'surname', 'name', filterProp)
    if checkFn(e[1], e[2]) and filter == e[3] then
      table.insert(found, v)
      foundSize = foundSize + 1

      if foundSize >= maxSize then
        cursor = cursor + i
        break
      end
    end
  end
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
  end
end

if cursor == start then cursor = cursor + #staff end

if cursor >= redis.call('llen', 'staff_all') then cursor = 0 end

return { cursor, unpack(found) }
