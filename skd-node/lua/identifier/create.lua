--------------------------------------------------------------------------------
-- CREATE identifier LUA REDIS EXTENSION                                            --
--------------------------------------------------------------------------------
-- Checks identifier for existence and if it does not exist - creates new
-- Expects identifier code as string in KEYS[1] and identifier data as JSON
-- string in ARGV[1]
-- Returns nil if identifier already exists, 'ok' on success
--------------------------------------------------------------------------------

local code = KEYS[1]
local cardKey = 'card:'..code
local deletedCardKey = 'card:deleted:'..code

redis.call('select', 0)

if redis.call('exists', deletedCardKey) == 1 then
  local ttl = redis.call('ttl', deletedCardKey)
  local ttlHours = math.floor(ttl / 3600)
  local ttlMinutes = math.floor(ttl / 60 % 60)
  local ttlSec = ttl / 1 % 60
  return { 'error', 425, 'Идентификатор '..code..' был добавлен ранее, время до возможности повторного добавления '..ttlHours..' часов '..ttlMinutes..' минут '..ttlSec..' секунд' }
end

-- Indexes to create
local SORTABLE_COLUMNS = { 'active_from', 'active_to', 'user' }

if redis.call('exists', cardKey) == 1 then return nil end

local params = cjson.decode(ARGV[1])

params.user_uuid = ''
if params.disposable then params.disposable = '1' else params.disposable = '' end
if params.no_expire_delete then params.no_expire_delete = '1' else params.no_expire_delete = '' end

params.rev_id = 0
local args = {}
for k,v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end

for _, column in ipairs(SORTABLE_COLUMNS) do
  local value = params[column]

  if type(value) == 'string' then
    redis.call('zadd', 'indexes:identifier:'..column, 0, value..':'..code)
  else
    if value == nil then
      redis.call('zadd', 'indexes:identifier:'..column, 0, '0:'..code)
    else
      redis.call('zadd', 'indexes:identifier:'..column, value, '0'..':'..code)
    end
  end
end

redis.call('rpush', 'cards_all', code)
redis.call('hmset', cardKey, unpack(args))
if params.virtual == 1 then
    redis.call('rpush', 'cards_all_virtual', code)
end

return 'ok'
