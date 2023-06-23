--------------------------------------------------------------------------------
-- INIT IDENTIFIER SURNAME INDEXES LUA REDIS EXTENSION
--------------------------------------------------------------------------------
-- Initializes non-existing indexes
-- KEYS[1] - uuids chunck array as JSON string
-- KYS[2] - date now
-- Returns 'ok' if operation succeeded
--------------------------------------------------------------------------------

local uuids = KEYS[1]
local now = KEYS[2]
local indexName = 'indexes:identifier'

redis.call('select', 0)

local setIndex = function (field, value, key)
  local index = indexName..':'..field
  local score = redis.call('zscore', index, key)
  if score == nil or score == false then
    redis.call('zadd', index, value, key)
  end
end

for _, v in ipairs(cjson.decode(uuids)) do
  local id = 'card:'..v
  local user = redis.call('hget', id, 'user_uuid')
  local code = redis.call('hget', id, 'code')
  local surname = redis.call('hget', 'staff:'..user, 'surname')

  local activeFrom = redis.call('hget', id, 'active_from')
  if activeFrom == nil or activeFrom == false then
    activeFrom = now
  end

  local activeTo = redis.call('hget', id, 'active_to')
  if activeTo == nil or activeTo == false then
    activeTo = redis.call('hget', id, 'expire')
  end

  setIndex('active_to', activeTo, '0:'..code)
  setIndex('active_from', activeFrom, '0:'..code)
  if surname ~= false then
    setIndex('user', 0, surname..':'..code)
  else
    setIndex('user', 0, '0:'..code)
  end
end

return 'ok'
