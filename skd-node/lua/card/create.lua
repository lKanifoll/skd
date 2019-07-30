--------------------------------------------------------------------------------
-- CREATE CARD LUA REDIS EXTENSION                                            --
--------------------------------------------------------------------------------
-- Checks card for existance and if it does not exist - creates new
-- Expects card code as string in KEYS[1] and card data as JSON
-- string in ARGV[1]
-- Returns nil if card already exists, 'ok' and affected user if any
-- if operation succeeded, 'error' and description if error occured
--------------------------------------------------------------------------------

local code = KEYS[1]
local cardKey = 'card:'..code

redis.call('select', 0)

if redis.call('exists', cardKey) == 1 then return nil end

local params = cjson.decode(ARGV[1])

local affectedUser
if params.user_uuid ~= '' then
  local tokenKey = 'token:'..params.user_uuid
  local staffKey = 'staff:'..params.user_uuid
  if redis.call('exists', tokenKey, staffKey) == 2 then
    redis.call('hset', tokenKey, cardKey, code)
    local name = redis.call('hmget', staffKey, 'surname', 'name', 'second_name')
    affectedUser = { uuid = params.user_uuid, name = name[1]..' '..name[2]..' '..name[3] }
  else
    return { 'error', 'Bad user UUID' }
  end
end

params.rev_id = 0
local args = {}
for k,v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('rpush', 'cards_all', code)
redis.call('hmset', cardKey, unpack(args))

if affectedUser == nil then
  return { 'ok' }
else
  return { 'ok', unpack(affectedUser) }
end
