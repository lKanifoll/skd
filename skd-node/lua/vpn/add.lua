--------------------------------------------------------------------------------
-- ADD CONTROLLER TO VPN MEMBERS LIST LUA REDIS EXTENSION                     --
--------------------------------------------------------------------------------
-- Adds new member to VPN list
-- Expects all KEYS and ARGS as strings
-- KEYS[1] - new controller serial
-- ARGV[1] - replication flag ('r') nil
-- Returns added serial
--------------------------------------------------------------------------------

local serial = KEYS[1]
local replica = ARGV[1] == 'r'

redis.call('select', 4)

redis.call('lrem', 'vpn_members', 1, serial)
redis.call('rpush', 'vpn_members', serial)

if replica then
  local queue = redis.call('lrange', 'commands_queue', 0, -1)
  for i, v in ipairs(queue) do
    redis.call('rpush', 'command:'..v..'receivers', serial)
  end

  redis.call('select', 5)
  queue = redis.call('lrange', 'commands_queue', 0, -1)
  for i, v in ipairs(queue) do
    redis.call('rpush', 'command:'..v..'receivers', serial)
  end
end

redis.call('select', 4)

return serial
