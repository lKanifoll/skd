--------------------------------------------------------------------------------
-- UPDATE STAFF PROPERTY PARAMETERS LUA REDIS EXTENSION                            --
--------------------------------------------------------------------------------
-- Updates staff property parameters. All KEYS and ARGV are string values
-- KEYS[1] - staff property name
-- ARGV[1] - new staff property parameters as JSON string
-- ARGV[2] - replication flag ('r') to allow creation on update or nil
-- ARGV[3] - arbitration victory flag ('false'-defeat, 'true'-victory)
-- Returns nil if staff property does not exist, 'error' if new property name
-- already exists, 'ok' otherwise
--------------------------------------------------------------------------------

local oldName = KEYS[1]
local userType = KEYS[2]
local key = userType..'_property:'..oldName

redis.call('select', 0)

local replica = ARGV[2] == 'r'
local exists = redis.call('exists', key) == 1
if not replica and not exists then return nil end

local params = cjson.decode(ARGV[1])
local newKey = userType..'_property:'..params.name

-- On replication, check which revision to take (our or new)
local rev_id = tonumber(redis.call('hget', key, 'rev_id'))
if rev_id == false then rev_id = 0 end
if replica then
  if rev_id > params.rev_id then return nil end
  if rev_id == params.rev_id and ARGV[3] == 'true' then return nil end
else
  params.rev_id = rev_id + 1
end

local updateNoCreate = replica and not exists
if oldName ~= params.name or updateNoCreate then
  if redis.call('exists', newKey) == 1 and not replica then
    return { 'error', 'Property "'..params.name..'" already exists' }
  end
  redis.call('lrem', userType..'_properties_all', 1, oldName)
  redis.call('rpush', userType..'_properties_all', params.name)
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
