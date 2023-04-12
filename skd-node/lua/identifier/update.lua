--------------------------------------------------------------------------------
-- UPDATE IDENTIFIER PARAMETERS LUA REDIS EXTENSION                                 --
--------------------------------------------------------------------------------
-- Recrods identifier parameters. All KEYS and ARGV are string values
-- KEYS[1] - identifier code
-- ARGV[1] - identifier parameters as JSON string
-- ARGV[2] - replication flag ('r') to create on update or nil
-- ARGV[3] - arbitration victory flag ('false'-defeat, 'true'-victory)
-- Returns 'ok' on success, nil if identifier already exists
--------------------------------------------------------------------------------

local code = KEYS[1]
local cardKey = 'card:'..code

-- Indexes to create
local SORTABLE_COLUMNS = { 'active_from', 'active_to' }

redis.call('select', 0)
local replica = ARGV[2] == 'r'
local exists = redis.call('exists', cardKey) == 1
if not replica and not exists then return nil end

local params = cjson.decode(ARGV[1])
if params.disposable then params.disposable = '1' else params.disposable = '' end
if params.no_expire_delete then params.no_expire_delete = '1' else params.no_expire_delete = '' end

-- On replication, check which revision to take
local rev_id = tonumber(redis.call('hget', cardKey, 'rev_id'))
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

params.user_uuid = redis.call('hget', cardKey, 'user_uuid')

for _, column in ipairs(SORTABLE_COLUMNS) do
  local value = params[column]
  local oldValue = redis.call('hget', cardKey, column)

  if type(value) == 'string' then
    redis.call('zrem', 'indexes:identifier:'..column, oldValue..':'..code)
  else
    redis.call('zrem', 'indexes:identifier:'..column, '0:'..code)
  end

  if type(value) == 'string' then
    redis.call('zadd', 'indexes:identifier:'..column, 0, value..':'..code)
  else
    redis.call('zadd', 'indexes:identifier:'..column, value, '0:'..code)
  end
end

if replica and not exists then
  redis.call('rpush', 'cards_all', uuid)
end

redis.call('hmset', cardKey, unpack(args))

return 'ok'
