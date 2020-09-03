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
redis.call('hdel', 'vpn_members_licence', serial)

-- Cleanup replication queues if we are alone
if redis.call('llen', 'vpn_members') == 0 then
  redis.call('flushdb')
  redis.call('select', 5)
  redis.call('flushdb')
end

return serial
