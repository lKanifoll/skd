--------------------------------------------------------------------------------
-- UPDATING SENSOR STATE REDIS EXTENSION                                                 --
--------------------------------------------------------------------------------
-- UPDATE SENSOR STATE
-- KEYS[1] - String object with update data:
-- {device_addr: string, subdev_addr: string, state: boolean, controller: string }
--------------------------------------------------------------------------------

local update = cjson.decode(KEYS[1])

redis.call('select', 1)

local addr = redis.call('get', 'device_search:' .. update.controller.. ':'.. update.device_addr)
if addr ~= nil and addr ~= false and addr ~= '' then
  redis.call('hset', 'device_subdev:' .. addr .. ':' .. update.subdev_addr, 'actual_state', tostring(update.state))
end

return 'ok'
