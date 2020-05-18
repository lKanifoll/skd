--------------------------------------------------------------------------------
-- SET R3 INTEGRATION CONFIGURATION                                           --
--------------------------------------------------------------------------------
-- Sets new R3 integration configuration
-- KEYS[1] - config as JSON string
-- Returns 'ok'
--------------------------------------------------------------------------------
local params = cjson.decode(KEYS[1])

redis.call('select', 1)

local args = {}
for k,v in pairs(params) do
  table.insert(args, k)
  table.insert(args, v)
end
redis.call('hmset', 'r3_integration', unpack(args))

return 'ok'
