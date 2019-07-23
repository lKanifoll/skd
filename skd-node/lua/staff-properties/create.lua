--------------------------------------------------------------------------------
-- CREATE STAFF PROPERTIES LUA REDIS EXTENSION                                --
--------------------------------------------------------------------------------
-- Checks few staff properties for existance and if they does not exist - creates new
-- KEYS[1] - array of properties names as JSON string
-- ARGV[1] - array of properties data as JSON string
-- Returns nil if any of properties already exists, 'ok' if operation succeeded
--------------------------------------------------------------------------------

local names = cjson.decode(KEYS[1])

redis.call('select', 0)

for i, v in ipairs(names) do
  if redis.call('exists', 'staff_property:'..v) ~= 0 then return nil end
end

redis.call('rpush', 'staff_properties_all', unpack(names))
local props = cjson.decode(ARGV[1])
for i, prop in ipairs(props) do
  local args = {}
  if prop.required == true then prop.required = 1 else prop.required = 0 end
  if prop.show_in_search == true then prop.show_in_search = 1 else prop.show_in_search = 0 end
  prop.default = nil
  for k, v in pairs(prop) do
    table.insert(args, k)
    table.insert(args, v)
  end
  redis.call('hmset', 'staff_property:'..prop.name, unpack(args))
end

return 'ok'
