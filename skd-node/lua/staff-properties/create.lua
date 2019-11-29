--------------------------------------------------------------------------------
-- CREATE STAFF PROPERTIES LUA REDIS EXTENSION                                --
--------------------------------------------------------------------------------
-- Checks few staff properties for existance and if they does not exist - creates new
-- KEYS[1] - array of properties names as JSON string
-- ARGV[1] - array of properties data as JSON string
-- ARGV[2] - replication flag ('r') to allow creation on update or nil
-- Returns nil if all properties already exist, 'ok' if operation succeeded
--------------------------------------------------------------------------------

local names = cjson.decode(KEYS[1])

redis.call('select', 0)

local replica = ARGV[2] == 'r'
local allProps = cjson.decode(ARGV[1])
local newProps = {}
for i, v in ipairs(names) do
  if redis.call('exists', 'staff_property:'..v) == 0 then
    table.insert(newProps, allProps[i])
  elseif not replica then return nil
  end
end

redis.call('rpush', 'staff_properties_all', unpack(names))
for i, prop in ipairs(newProps) do
  local args = {}
  if prop.required == true then prop.required = 1 else prop.required = 0 end
  if prop.show_in_search == true then prop.show_in_search = 1 else prop.show_in_search = 0 end
  prop.default = nil
  prop.rev_id = 0
  for k, v in pairs(prop) do
    table.insert(args, k)
    table.insert(args, v)
  end
  redis.call('hmset', 'staff_property:'..prop.name, unpack(args))
end

return 'ok'
