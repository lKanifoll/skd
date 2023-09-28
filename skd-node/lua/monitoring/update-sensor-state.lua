--------------------------------------------------------------------------------
-- UPDATING SENSOR STATE REDIS EXTENSION                                                 --
--------------------------------------------------------------------------------
-- UPDATE SUBDEVICE PARAMETERS
-- KEYS[1] - String object with update data:
-- {device_addr: string, subdev_addr: string, state?: boolean, status?: string, controller: string, type: string }
--------------------------------------------------------------------------------

local update = cjson.decode(KEYS[1])

redis.call('select', 1)

local addr = redis.call('get', 'device_search:' .. update.controller.. ':'.. update.device_addr)
if addr ~= nil and addr ~= false and addr ~= '' then
  local key = 'device_subdev:' .. addr .. ':' .. update.subdev_addr
  if update.state ~= nil and update.type == 'DISCRETE INPUT EVENT' then
    redis.call('hset', key, 'actual_state', tostring(update.state))
  end

  if update.status ~= nil and update.type == 'STATUS' then
    redis.call('hset', key, 'status', update.status)
  end
end

return 'ok'
