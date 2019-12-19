--------------------------------------------------------------------------------
-- MERGE APB DATA LUA REDIS EXTENSION                                         --
--------------------------------------------------------------------------------
-- Sets the youngest apb data
-- KEYS[1] - user UUID
-- ARGV[1] - user replica terra
-- ARGV[2] - user replica timestamp
-- Returns 'ok'
--------------------------------------------------------------------------------
local key = 'token:'..KEYS[1]..':apb'

local oldTs = redis.call('hget', key, 'ts')
if oldTs == '' or oldTs == false then
  redis.call('hmset', key, 'terra', ARGV[1], 'ts', ARGV[2])
  return 'ok'
end

local oldTs = tonumber(oldTs)
local newTs = tonumber(ARGV[2])
if oldTs == nil or oldTs < newTs then
  redis.call('hmset', key, 'terra', ARGV[1], 'ts', ARGV[2])
end

return 'ok'
