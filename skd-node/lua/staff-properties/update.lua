--------------------------------------------------------------------------------
-- UPDATE STAFF PROPERTY PARAMETERS LUA REDIS EXTENSION                            --
--------------------------------------------------------------------------------
-- Updates staff property parameters. All KEYS and ARGV are string values
-- KEYS[1] - staff property name
-- ARGV[1] - new staff property parameters as JSON string
-- Returns nil if staff property does not exist, 'error' if new property name
-- already exists, 'ok' otherwise
--------------------------------------------------------------------------------

local oldName = KEYS[1]
local key = 'staff_property:'..oldName

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

local params = cjson.decode(ARGV[1])
local newKey = 'staff_property:'..params.name

if oldName ~= params.name then
  if redis.call('exists', newKey) == 1 then
    return { 'error', 'Property "'..params.name..'" already exists' }
  end
  redis.call('lrem', 'staff_properties_all', 1, oldName)
  redis.call('rpush', 'staff_properties_all', params.name)
end

redis.call('del', key)

local args = {}
if params.required == true then params.required = 1 else params.required = 0 end
if params.show_in_search == true then params.show_in_search = 1 else params.show_in_search = 0 end
params.default = nil
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('hmset', newKey, unpack(args))

return 'ok'
