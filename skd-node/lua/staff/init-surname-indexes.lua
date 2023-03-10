--------------------------------------------------------------------------------
-- INIT STAFF SURNAME INDEXES LUA REDIS EXTENSION
--------------------------------------------------------------------------------
-- Initializes non-existing indexes for indexes:staff:surname zset
-- KEYS[1] - uuids chunck array as JSON string
-- Returns 'ok' if operation succeeded
--------------------------------------------------------------------------------

local uuids = KEYS[1]

redis.call('select', 0)

for _, v in ipairs(cjson.decode(uuids)) do
  local surname = redis.call('hget', 'staff:'..v, 'surname')
  local key = surname..':'..v

  if redis.call('zscore', 'indexes:staff:surname', key) ~= nil then
    redis.call('zadd', 'indexes:staff:surname', 0, key)
  end
end

return 'ok'
