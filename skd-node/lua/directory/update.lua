--------------------------------------------------------------------------------
-- UPDATE DIRECTORY PARAMETERS LUA REDIS EXTENSION                            --
--------------------------------------------------------------------------------
-- Updates directory parameters. All KEYS and ARGV are string values
-- KEYS[1] - directory name
-- ARGV[1] - new directory parameters as JSON string
-- Returns nil if directory does not exist, 'ok' otherwise
--------------------------------------------------------------------------------

local oldName = KEYS[1]
local key = 'directory:'..oldName
local valuesKey = 'directory_values:'..oldName

redis.call('select', 0)

if redis.call('exists', key) == 0 then return nil end

local params = cjson.decode(ARGV[1])

if oldName ~= params.name then
  redis.call('lrem', 'directories_all', 1, oldName)
  redis.call('rpush', 'directories_all', params.name)
end
redis.call('del', key, valuesKey)

redis.call('del', 'directory_values:'..oldName)
if #params.values ~= 0 then
  redis.call('rpush', 'directory_values:'..params.name, unpack(params.values))
end

params.values = nil
local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('hmset', 'directory:'..params.name, unpack(args))

return 'ok'
