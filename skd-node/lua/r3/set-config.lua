--------------------------------------------------------------------------------
-- SET R3 CONFIGURATION                                           --
--------------------------------------------------------------------------------
-- Sets new R3 integration configuration
-- KEYS[1] - config as JSON string
-- Returns 'ok'
--------------------------------------------------------------------------------
redis.call('select', 1)
redis.call('set', 'r3_config', KEYS[1])

return 'ok'
