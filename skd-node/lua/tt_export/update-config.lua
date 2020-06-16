--------------------------------------------------------------------------------
-- UPDATE APB EXPORT CONFIG PARAMETERS LUA REDIS EXTENSION                    --
--------------------------------------------------------------------------------
-- Recrods configuration parameters. All KEYS and ARGV are string values
-- KEYS[1] - UUID
-- KEYS[2] - config type (export or report)
-- ARGV[1] - config as JSON string
-- ARGV[2] - replication flag ('r') to create on update or nil
-- ARGV[3] - arbitration virctory flag ('false'-defeat, 'true'-victory)
-- Returns 'ok' on success, nil if configuration already exists
--------------------------------------------------------------------------------

local uuid = KEYS[1]
local type = KEYS[2]
local key = 'apb_'..type..'_config:'..uuid

redis.call('select', 1)
local replica = ARGV[2] == 'r'
local exists = redis.call('exists', key) == 1
if not replica and not exists then return nil end

local params = cjson.decode(ARGV[1])

-- On replication, check which revision to take
local rev_id = tonumber(redis.call('hget', key, 'rev_id'))
if rev_id == false then rev_id = 0 end
if replica then
  if rev_id > params.rev_id then return nil end
  if rev_id == params.rev_id and ARGV[3] == 'true' then return nil end
else
  params.rev_id = rev_id + 1
end

local args = {}
for k,v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

if replica and not exists then
  redis.call('rpush', 'apb_'..type..'_configs_all', uuid)
end

redis.call('hmset', key, unpack(args))

return 'ok'
