--------------------------------------------------------------------------------
-- ADD CONTROLLER FOUND BY CONTROLLER SEARCH LUA REDIS EXTENSION              --
--------------------------------------------------------------------------------
-- Adds newly found controlled
-- KEYS[1] - controller serial
-- ARGV[1] - controller data as JSON string
-- Returns 'ok' if operation succeeded
--------------------------------------------------------------------------------

local serial = KEYS[1]

return 'ok'
