--------------------------------------------------------------------------------
-- REMOVE CONTROLLER FROM VPN MEMBERS LIST LUA REDIS EXTENSION                --
--------------------------------------------------------------------------------
-- Remove member from VPN list
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - new controller serial
-- Returns removed serial
--------------------------------------------------------------------------------

local serial = KEYS[1]

redis.call('select', 4)

redis.call('lrem', 'vpn_members', 1, serial)

-- Remove controller from replication queues
local queue = redis.call('lrange', 'commands_queue', 0, -1)
for i, uuid in ipairs(queue) do
  local key = 'command:'..uuid..':receivers'
  redis.call('lrem', key, 0, serial)
  local left = redis.call('llen', key)
  if left == 0 then
    redis.call('del', 'command:'..uuid, key)
    redis.call('lrem', 'commands_queue', 1, uuid)
  end
end

redis.call('select', 5)
local queue = redis.call('lrange', 'commands_queue', 0, -1)
for i, uuid in ipairs(queue) do
  local key = 'command:'..uuid..':receivers'
  redis.call('lrem', key, 0, serial)
  local left = redis.call('llen', key)
  if left == 0 then
    redis.call('del', 'command:'..uuid, key)
    redis.call('lrem', 'commands_queue', 1, uuid)
  end
end

return serial
