--------------------------------------------------------------------------------
-- SET R3 CONFIGURATION                                           --
--------------------------------------------------------------------------------
-- Sets new R3 integration configuration
-- KEYS[1] - config as JSON string
-- KEYS[2] - configs as JSON string
-- Returns 'ok'
--------------------------------------------------------------------------------
local controllers = cjson.decode(KEYS[1])
local configs = cjson.decode(KEYS[2])

redis.call('select', 1)

-- Delete old configuration
local oldCtls = redis.call('lrange', 'r3_config:controllers', 0, -1)
for i, v in ipairs(oldCtls) do
  redis.call('del', 'r3_config:'..v)
end
redis.call('del', 'r3_config:controllers')

for i, v in ipairs(configs) do
  redis.call('rpush', 'r3_config:controllers', controllers[i])
  redis.call('set', 'r3_config:'..controllers[i], v)
end

return 'ok'
