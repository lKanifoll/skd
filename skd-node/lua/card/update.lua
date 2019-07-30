--------------------------------------------------------------------------------
-- UPDATE CARD PARAMETERS LUA REDIS EXTENSION                                 --
--------------------------------------------------------------------------------
-- Recrods card parameters. All KEYS and ARGV are string values
-- KEYS[1] - card code
-- ARGV[1] - card parameters as JSON string
-- ARGV[2] - replication flag ('r') to create on update or nil
-- ARGV[3] - arbitration virctory flag ('false'-defeat, 'true'-victory)
-- Returns 'ok' on success, nil if card already exists
--------------------------------------------------------------------------------

local code = KEYS[1]
local cardKey = 'card:'..code

redis.call('select', 0)
local replica = ARGV[2] == 'r'
if not replica and redis.call('exists', cardKey) == 0 then return nil end

local params = cjson.decode(ARGV[1])

-- On replication, check which revision to take
local rev_id = tonumber(redis.call('hget', cardKey, 'rev_id'))
if replica then
  if rev_id == nil then rev_id = 0 end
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

params.user_uuid = redis.call('hget', cardKey, 'user_uuid')

if replica then
  redis.call('lrem', 'cards_all', 1, code)
  redis.call('rpush', 'cards_all', code)
end

redis.call('hmset', cardKey, unpack(args))

return 'ok'
