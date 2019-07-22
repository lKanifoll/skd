--------------------------------------------------------------------------------
-- CLEANUP OLD DEVICE SEARCH RESULTS LUA REDIS EXTENSION                      --
--------------------------------------------------------------------------------
-- Removes devices that were found earlier specified date
-- KEYS[1] - timestamp to remove from
-- Returns 'ok' if operation succeeded
--------------------------------------------------------------------------------

local ts = tonumber(KEYS[1])

redis.call('select', 3)

local devices = redis.call('lrange', 'found_devices_all', 0, -1)
for i, dev in ipairs(devices) do
  local key = 'found_device:'..dev
  local devTs = tonumber(redis.call('hget', key, 'timestamp'))
  if devTs == nil then devTs = 0 end
  if devTs < ts then
    -- Remove subdevices
    local subsKey = 'found_device_subdevs:'..dev
    for ii, sub in ipairs(redis.call('lrange', subsKey, 0 , -1)) do
      redis.call('del', 'found_device_subdev'..dev..':'..sub)
    end
    -- Remove device
    redis.call('del', key, subsKey)
    redis.call('lrem', 'found_devices_all', 1, dev)
  end
end

return 'ok'
