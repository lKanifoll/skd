--------------------------------------------------------------------------------
-- CREATE DIRECTORY LUA REDIS EXTENSION                                       --
--------------------------------------------------------------------------------
-- Checks directory for existance and if it does not exist - creates new
-- KEYS[1] - directory name
-- ARGV[1] - directory data as JSON string
-- Returns nil if directory already exists, 'ok' if operation succeeded
--------------------------------------------------------------------------------

local name = KEYS[1]
local key = 'directory:'..name

redis.call('select', 0)

if redis.call('exists', key) == 1 then return nil end

local params = cjson.decode(ARGV[1])
local valuesKey = 'directory_values:'..name
if #params.values ~= 0 then
  for i, v in ipairs(params.values) do
    redis.call('rpush', valuesKey, v)
  end
end

local args = {}
params.values = nil
params.rev_id = 0
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('hmset', key, unpack(args))
redis.call('rpush', 'directories_all', name)

return 'ok'
