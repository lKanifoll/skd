--------------------------------------------------------------------------------
-- UPDATE DIRECTORY PARAMETERS LUA REDIS EXTENSION                            --
--------------------------------------------------------------------------------
-- Updates directory parameters. All KEYS and ARGV are string values
-- KEYS[1] - directory name
-- ARGV[1] - new directory parameters as JSON string
-- ARGV[2] - replication flag ('r') to allow creation on update or nil
-- ARGV[4] - arbitration virctory flag ('false'-defeat, 'true'-victory)
-- Returns nil if directory does not exist, 'ok' otherwise
--------------------------------------------------------------------------------

local oldName = KEYS[1]
local key = 'directory:'..oldName
local valuesKey = 'directory_values:'..oldName

redis.call('select', 0)

local exists = redis.call('exists', key) == 1
local replica = ARGV[2] == 'r'
if not replica and not exists then return nil end

local params = cjson.decode(ARGV[1])

-- On replication, check which revision to take (our or new)
local rev_id = tonumber(redis.call('hget', key, 'rev_id'))
if rev_id == false then rev_id = 0 end
if replica then
  if rev_id > params.rev_id then return nil end
  if rev_id == params.rev_id and ARGV[4] == 'true' then return nil end
else
  params.rev_id = rev_id + 1
end

local updateNoCreate = replica and not exists
if oldName ~= params.name or updateNoCreate then
  redis.call('lrem', 'directories_all', 1, oldName)
  redis.call('rpush', 'directories_all', params.name)
  redis.call('sort', 'directories_all', 'alpha', 'store', 'directories_all')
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
