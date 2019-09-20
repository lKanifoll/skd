--------------------------------------------------------------------------------
-- STAFF SEARCH LUA REDIS EXTENSION                                           --
--------------------------------------------------------------------------------
-- Searches for staff by SNS search
-- Expects all parameters as strings
-- KEYS[1] - surname search query
-- KEYS[2] - name search query
-- KEYS[3] - second name search query
-- KEYS[4] - id to start from
-- KEYS[5] - data analyzation chunk size
-- KEYS[6] - max search results count
-- Returns { <search_cursor>, <uuid>, <uuid>, ... }
--------------------------------------------------------------------------------

local name = KEYS[1]
local surname = KEYS[2]
local secondName = KEYS[3]
local start = tonumber(KEYS[4])
local chunkSize = tonumber(KEYS[5])
local maxSize = tonumber(KEYS[6])

local found = {}
local staff = redis.call('lrange', 'cards_all', start, start + chunkSize)

if #staff == 0 then return cjson.encode({ 0, found }) end

local cursor = start
for i, v in ipairs(staff) do
  local key = 'staff:'..v

  local e = redis.call('hmget', key, 'surname', 'name', 'second_name' )
  if string.find(e[1]..'_'..e[2]..'_'..e[3], name) ~= nil then
    table.insert(found, v)
    foundSize = foundSize + 1
  end

  if foundSize == maxSize then
    cursor = cursor + i
    break
  end
end

if cursor == start then cursor = cursor + #cards end

if cursor >= redis.call('llen', 'cards_all') then cursor = 0 end

return { 0, unpack(found) }
