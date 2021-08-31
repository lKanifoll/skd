--------------------------------------------------------------------------------
-- CREATE ACCESS_CONTROL_PLAN LUA REDIS EXTENSION                                       --
--------------------------------------------------------------------------------
-- Checks directory for existence and if it does not exist - creates new
-- KEYS[1] - access_control_plan uuid
-- ARGV[1] - access_control_plan data as JSON string
-- Returns nil if access_control_plan already exists, 'ok' if operation succeeded
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'access_control_plan:'..uuid

local function setMarkers(markers)
  for markerNum, markerObj in pairs(markers) do
    local args_ = {}
    local markerKey = key..':marker:'..markerNum
    for name, value in pairs(markerObj) do
      table.insert(args_, name)
      table.insert(args_, value)
    end
    redis.call('hmset', markerKey, unpack(args_))
  end
end

redis.call('select', 0)

if redis.call('exists', key) == 1 then return nil end

local params = cjson.decode(ARGV[1])
local markers = params.markers
-- params.markers = nil
params.markers = cjson.encode(markers)

setMarkers(markers)

local args = {}
params.rev_id = 0
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

-- local unpackedArgs = unpack(args)
-- if (unpackedArgs != nil) then redis.call('hmset', key, unpackedArgs) end

redis.call('hmset', key, unpack(args))
redis.call('rpush', 'access_control_plan_all', uuid)

return 'ok'
