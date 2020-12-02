--------------------------------------------------------------------------------
-- UPDATE BIOMETRY PARAMETERS LUA REDIS EXTENSION                            --
--------------------------------------------------------------------------------
-- Updates biometry parameters. All KEYS and ARGV are string values
-- KEYS[1] - biometry uuid
-- ARGV[1] - new biometry parameters as JSON string
-- ARGV[2] - replication flag ('r') to create on update or nil
-- ARGV[3] - arbitration victory flag ('false'-defeat, 'true'-victory)
-- Returns nil if biometry does not exist, 'ok' otherwise
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local key = 'biometry:'..uuid

redis.call('select', 0)

local replica = ARGV[2] == 'r'
local exists = redis.call('exists', key) == 1
if not replica and exists == 0 then return nil end

local params = cjson.decode(ARGV[1])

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
  redis.call('rpush', 'biometry_all', uuid)
end

local oldController = redis.call('hget', key, 'controller')
if params.controller ~= oldController then
  redis.call('lrem', 'biometry_by_controller:'..oldController, 1, uuid)
  redis.call('rpush', 'biometry_by_controller:'..params.controller, uuid)
end

redis.call('hmset', key, unpack(args))

return 'ok'
