--------------------------------------------------------------------------------
-- CREATE ACCESS PROFILE LUA REDIS EXTENSION                                  --
--------------------------------------------------------------------------------
-- Checks access profile for existence and if it does not exist - creates new
-- KEYS[1] - access profile UUID
-- ARGV[1] - access profile data as JSON string
-- ARGV[2] - access profile points data as JSON string
-- ARGV[3] - acces profile floors data as JSON string
-- Returns nil if access profile already exists, 'ok' if operation succeeded,
-- 'error' and description in case of error
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_profile:'..uuid

redis.call('select', 0)

if redis.call('exists', key) == 1 then return nil end

local points = cjson.decode(ARGV[2])

-- Add access points
local args = {}
for k, v in pairs(points) do
  if redis.call('exists', 'access_point:'..k) == 0 then
    return { 'error', 'Access point '..k..' does not exist' }
  end
  if v ~= '' and redis.call('exists', 'schedule:data:'..v) == 0 then
    return { 'error', 'Schedule '..v..' does not exist' }
  end

  table.insert(args, k)
  table.insert(args, v)
end
if #args ~= 0 then
  redis.call('hmset', 'access_profile_points:'..uuid, unpack(args))
end

-- Set parameters
local params = cjson.decode(ARGV[1])
params.rev_id = 0
args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

if params.self_access_profile ~= nil then
    local self_point = {}
    redis.call('hmset', 'access_profile_self:'..uuid, 'controller', params.self_point)
    redis.call('rpush', 'access_profile_self_all', uuid)
    args['self_point'] = nil
end

redis.call('hmset', key, unpack(args))
redis.call('rpush', 'access_profiles_all', uuid)

local floors = cjson.decode(ARGV[3])
for pointUuid, floor in pairs(floors) do
    local args = {}
    for k, v in pairs(floor) do
      table.insert(args, k)
      table.insert(args, v)
    end

    if #args ~= 0 then
      redis.call('hmset', 'access_profile_points:'..uuid..':floors:'..pointUuid, unpack(args))
    end
end


return 'ok'
