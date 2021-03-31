--------------------------------------------------------------------------------
-- UPDATE OSDP LINES BACKUP LUA REDIS EXTENSION                               --
--------------------------------------------------------------------------------
-- Recrods osdp lines backup configuration. All KEYS and ARGV are string values
-- KEYS[1] - new configuration as JSON string
-- KEYS[2] - new revision id
-- ARGV[1] - replication flag ('r') to create on update or nil
-- ARGV[2] - arbitration victory flag ('false'-defeat, 'true'-victory)
-- Returns 'ok' on success
--------------------------------------------------------------------------------

local params = cjson.parse(KEYS[1])

local key = 'osdp_lines_backup'
local listKey = 'osdp_lines_backup_controllers'

-- On replication, check which revision to take
local rev_id = tonumber(redis.call('hget', key, 'rev_id'))
if rev_id == false then rev_id = 0 end
if replica then
  if rev_id > params.rev_id then return nil end
  if rev_id == params.rev_id and ARGV[3] == 'true' then return nil end
else
  redis.call('hset', key, rev_id + 1)
end

-- Remove old
local controllers = redis.call('lrange', listKey, 0, -1)
for i, v in controllers do
  redis.call('del', key..':'..v..':line_1', key..':'..v..':line_2')
end
redis.call('del', listKey)

-- Setup new
for i, v in params do
  redis.call('rpush', listKey, v.serial)
  redis.call('hmset', key..':'..v..':line_1', unpack(v.line_1))
  redis.call('hmset', key..':'..v..':line_2', unpack(v.line_2))
end

return 'ok'