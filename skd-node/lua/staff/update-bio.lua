--------------------------------------------------------------------------------
-- UPDATE STAFF PARAMETERS LUA REDIS EXTENSION                                --
--------------------------------------------------------------------------------
-- Record employee data. All KEYS and ARGV are strings
-- KEYS[1] - employee UUID
-- ARGV[1] - old cards array as JSON string
-- ARGV[2] - replication flag ('r') to allow creation on update or nil
-- ARGV[3] - arbitration victory flag ('false'-defeat, 'true'-victory)
-- Returns nil if staff with uuid does not exist, ok if operation succeeded,
-- error and description otherwise
--------------------------------------------------------------------------------

local tokenKey = 'token:'..KEYS[1]..':bio'

redis.call('select', 0)

local replica = ARGV[2] == 'r'
local exists = redis.call('exists', tokenKey)
if not replica and not exists then
  return nil
end

local tokenParams = cjson.decode(ARGV[1])

-- On replication, check which revision to take (our or new)
local rev_id = tonumber(redis.call('hget', tokenKey, 'rev_id'))
if rev_id == false then rev_id = 0 end
if replica then
  if rev_id > tokenParams.rev_id then return nil end
  if rev_id == tokenParams.rev_id and ARGV[3] == 'true' then return nil end
else
  tokenParams.rev_id = rev_id + 1
end

local tokenArgs = {}
for k, v in pairs(tokenParams) do
  table.insert(tokenArgs, k)
  table.insert(tokenArgs, v)
end
redis.call('del', tokenKey)
redis.call('hmset', tokenKey, unpack(tokenArgs))

return 'ok'
