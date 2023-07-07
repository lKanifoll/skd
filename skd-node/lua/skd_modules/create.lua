--------------------------------------------------------------------------------
-- CREATE MODULE LUA REDIS EXTENSION                                          --
--------------------------------------------------------------------------------
-- Checks module for existence and if it does not exist - creates new
-- Expects access_point_type and id as string in KEYS[1] and KEYS[2] respectively
-- and module data as JSON string in ARGV[1]
-- Returns nil if module already exists, 'ok' on success
--------------------------------------------------------------------------------

local access_point_type = KEYS[1]
local id = KEYS[2]
local moduleKey = 'sdk_modules:'..access_point_type..':'..id

redis.call('select', 0)

if redis.call('exists', moduleKey) == 1 then return nil end

local params = cjson.decode(ARGV[1])

params.user_uuid = ''
if params.disposable then params.disposable = '1' else params.disposable = '' end

params.rev_id = 0
local args = {}
for k,v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

redis.call('rpush', 'sdk_modules_list_all', moduleKey)
redis.call('rpush', 'sdk_modules_list:'..access_point_type, moduleKey)
redis.call('hmset', moduleKey, unpack(args))

return 'ok'
