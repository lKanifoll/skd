--------------------------------------------------------------------------------
-- SET R3 INTEGRATION CONFIGURATION                                           --
--------------------------------------------------------------------------------
-- Sets new R3 integration configuration
-- KEYS[1] - integration state ('ACTIVE', 'INACTIVE')
-- KEYS[3] - configs per controller as JSON string
-- Returns 'ok'
--------------------------------------------------------------------------------
local state = KEYS[1]
local connections = cjson.decode(KEYS[2])

redis.call('select', 1)

-- Delete old configuration
local oldCtls = redis.call('lrange', 'r3_integration:controllers', 0, -1)
for i, v in ipairs(oldCtls) do
  redis.call('del', 'r3_integration:'..v)
end
redis.call('del', 'r3_integration:controllers')

redis.call('set', 'r3_integration:state', state)
for i, conn in ipairs(connections) do
  redis.call('rpush', 'r3_integration:controllers', conn.controller)
  local args = {}
  for k, v in pairs(conn) do
    table.insert(args, k)
    table.insert(args, v)
  end
  redis.call('hmset', 'r3_integration:'..conn.controller, unpack(args))
end

return 'ok'
