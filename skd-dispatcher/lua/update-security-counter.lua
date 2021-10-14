--------------------------------------------------------------------------------
-- UPDATE ON SECURITY AUTOMATION TIMER                                        --
--------------------------------------------------------------------------------
-- Sets the youngest apb data
-- KEYS[1] - user UUID
-- KEYS[2] - access point UUID
-- KEYS[3] - from side
-- Returns { <access point id to set on guard or empty string>, <on|off> }
--------------------------------------------------------------------------------
local userId = KEYS[1]
local apId = KEYS[2]
local fromSide = KEYS[3]

local personalApId = redis.call('hget', 'token:'..userId, 'access_point')

if personalApId == '' or personalApId == false then
  return { '', '' }
end

local point = redis.call('hmget', 'access_point:'..apId, 'on_guard_automation_point', 'on_guard_automation_entrance_is_b')
if point[1] ~= '1' then return { '', '' } end

local counter = redis.call('get', 'access_point:'..personalApId..':on_guard_counter')
if counter == '' or counter == false or counter == nil then
  counter = 0
else
  counter = tonumber(counter)
end

local oldVal = counter
if point[2] == '1' then
  if fromSide == 'b' then
    counter = counter + 1
  else
    counter = counter - 1
  end
else
  if fromSide == 'a' then
    counter = counter + 1
  else
    counter = counter - 1
  end
end

if counter < 0 then
  counter = 0
end

redis.call('set', 'access_point:'..personalApId..':on_guard_counter', counter)

if oldVal > 0 and counter == 0 then return { personalApId, 'on' } end
if oldVal == 0 and counter > 0 then return { personalApId, 'off' } end

return { '', '' }