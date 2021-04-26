--------------------------------------------------------------------------------
-- LIST IMAGES LUA REDIS EXTENSION                                            --
--------------------------------------------------------------------------------
-- Get images list chunk
-- KEYS[1] - cursor
-- KEYS[2] - max chunk size
-- Returns next images list chunk
--------------------------------------------------------------------------------
local cursor = KEYS[1]
local max = tonumber(KEYS[2])

local ret = {}
local gotImages = 0
local staff = nil

local staffIdx = 0
if cursor ~= '' then
  local found = false
  while not found do
    staff = redis.call('lrange', 'staff_all', staffIdx, staffIdx + 299)
    for i,v in ipairs(staff) do
      if v == cursor then
        staffIdx = staffIdx + 1
        found = true
        break
      end
    end
  end
end

while true do
  staff = redis.call('lrange', 'staff_all', staffIdx, staffIdx + 299)

  -- if #staff = 0 then

  for i,v in ipairs(staff) do
    if redis.call('exists', 'image:'..v) == 1 then
      table.insert(ret, v)
      gotImages = gotImages + 1
      if gotImages == max then return unpack(ret) end
    end
  end
end
