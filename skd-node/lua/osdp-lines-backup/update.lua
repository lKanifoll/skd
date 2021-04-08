--------------------------------------------------------------------------------
-- UPDATE OSDP LINES BACKUP LUA REDIS EXTENSION                               --
--------------------------------------------------------------------------------
-- Recrods osdp lines backup configuration. All KEYS and ARGV are string values
-- KEYS[1] - new configuration as JSON string
-- ARGV[1] - replication flag ('r') to create on update or nil
-- ARGV[2] - arbitration victory flag ('false'-defeat, 'true'-victory)
-- Returns 'ok' on success
--------------------------------------------------------------------------------

local params = cjson.decode(KEYS[1])

local key = 'osdp_lines_backup'
local listKey = 'osdp_lines_backup_controllers'

redis.call('select', 1)
local replica = ARGV[2] == 'r'

-- On replication, check which revision to take
local rev_id = tonumber(redis.call('hget', key, 'rev_id'))
if rev_id == false or rev_id == nil then rev_id = 0 end
if replica then
  if rev_id > params.rev_id then return nil end
  if rev_id == params.rev_id and ARGV[3] == 'true' then return nil end
else
  params.rev_id = rev_id + 1
end

-- Remove old
local controllers = redis.call('lrange', listKey, 0, -1)
for i, v in ipairs(controllers) do
  redis.call('del', key..':'..v..':line_1', key..':'..v..':line_2')
end
redis.call('del', listKey)

-- Setup new
for i, v in ipairs(params.backupers) do
  redis.call('rpush', listKey, v.controller)
  if v.line_1 ~= nil then redis.call('hmset', key..':'..v.controller..':line_1', 'controller', v.line_1.controller, 'line', v.line_1.line) end
  if v.line_2 ~= nil then redis.call('hmset', key..':'..v.controller..':line_2', 'controller', v.line_2.controller, 'line', v.line_2.line) end
end
redis.call('hset', key, 'rev_id', params.rev_id)

return 'ok'