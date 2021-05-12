--------------------------------------------------------------------------------
-- LIST STAFF BIO LUA REDIS EXTENSION                                            --
--------------------------------------------------------------------------------
-- Get staff bio list chunk
-- KEYS[1] - start index
-- KEYS[2] - max search chunk
-- Returns next images list chunk
--------------------------------------------------------------------------------
local cursor = tonumber(KEYS[1])
local max = tonumber(KEYS[2])

local ret = {}

redis.call('select', 0)

local staff = redis.call('lrange', 'staff_all', cursor, cursor + max - 1)

for i,v in ipairs(staff) do
  if redis.call('exists', 'staff:bio:'..v) == 1 then
    table.insert(ret, v)
  end
end

return ret