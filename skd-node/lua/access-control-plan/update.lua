--------------------------------------------------------------------------------
-- UPDATE ACCESS_CONTROL_PLAN PARAMETERS LUA REDIS EXTENSION                            --
--------------------------------------------------------------------------------
-- Updates access_control_plan parameters. All KEYS and ARGV are string values
-- KEYS[1] - access_control_plan uuid
-- ARGV[1] - new access_control_plan parameters as JSON string
-- ARGV[2] - replication flag ('r') to create on update or nil
-- ARGV[3] - arbitration victory flag ('false'-defeat, 'true'-victory)
-- Returns nil if access_control_plan does not exist, 'ok' otherwise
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

local replica = ARGV[2] == 'r'
local exists = redis.call('exists', key) == 1
if not replica and exists == 0 then return nil end

local params = cjson.decode(ARGV[1])
local markers = params.markers
-- params.markers = nil
params.markers = cjson.encode(markers)

setMarkers(markers)

-- On replication, check which revision to take (our or new)
local rev_id = tonumber(redis.call('hget', key, 'rev_id'))
if rev_id == false then rev_id = 0 end
if replica then
  if rev_id > params.rev_id then return nil end
  if rev_id == params.rev_id and ARGV[3] == 'true' then return nil end
else
  params.rev_id = rev_id + 1
end

local args = {}
for k, v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

if replica and not exists then
  redis.call('rpush', 'access_control_plan_all', uuid)
end

redis.call('hmset', key, unpack(args))

return 'ok'
