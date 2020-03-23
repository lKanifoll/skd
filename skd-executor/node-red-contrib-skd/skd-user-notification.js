const redis = require('redis')

function unsetNotification(db, script, uuid, addr, state) {
  if (!script) { return Promise.reject(new Error(`Skript remove-notification.lua not loaded!`)) }
  return new Promise((resolve, reject) => {
    db.evalsha(script, 3, uuid, addr, state, err => {
      if (err) { return reject(new Error(`Error removing device notification active state: ${err}`)) }
      resolve()
    })
  })
}

function setNotification(db, uuid, addr, config, state) {
  const id = `device_subdev:${uuid}:${addr}`
  return new Promise((resolve, reject) => {
    const multi = db.multi()
    multi.select(config.redis_config.db)
    multi.hset(id, 'state', state)
    multi.lrem('devices_have_notifications', 1, uuid)
    multi.rpush('devices_have_notifications', uuid)
    multi.select(config.redis_main.db)
    multi.exec(err => {
      if (err) { return reject(new Error(`Error setting device state: ${err}`)) }
      resolve()
    })
  })
}

function readNotification(db, uuid) {
  return new Promise((resolve, reject) => {
    db.hgetall(`user_notification:${uuid}`, (err, res) => {
      if (err) { return reject(new Error(`Error reading notification ${uuid} from db: ${err}`)) }
      resolve(res)
    })
  })
}

function readAccessPointState(db, uuid) {
  return new Promise((resolve, reject) => {
    db.hget(`access_point:${uuid}`, 'state', (err, res) => {
      if (err) { return reject(new Error(`Error reading access point ${uuid} state: ${err}`)) }
      resolve(res)
    })
  })
}

module.exports = function(RED) {
  function userNotification(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.USER_NOTIFICATION')
    const config = node.context().global.skdConfig
    const script = node.context().global.LuaLoader.getScriptSha('remove-notification.lua')

    const db = redis.createClient(config.redis_main)
    db.on('error', err => log.critical(`Redis error: ${err}`))

    node.on('input', async msg => {
      const event = msg.payload
      try {
        if (!event.device || !event.subdevice || !event.subdevice.notification) { return }

        // Record  state
        const state = event.data.state ? 1 : 0
        if (!('state' in event.subdevice)) { event.subdevice.state = state ? 0 : 1 }

        // Create notification
        if (event.subdevice.state != state) {
          const notification = await readNotification(db, event.subdevice.notification)
          if (notification.guarded_access_point) {
            const apState = await readAccessPointState(db, notification.guarded_access_point)
            if (apState !== 'GUARDED') {
              return
            }
          }
          const newMsg = {}
          if ((state != 0 && notification.sensor_type === 'NO') || (state == 0 && notification.sensor_type === 'NC')) {
            newMsg.payload = {
              type: notification.notification_type,
              reason: `Переход в состояние "${notification.state_description}"`,
              source: `${event.device.uuid}:${event.subdev_addr}`,
              source_type: 'HARDWARE',
              error_code: notification.error_code
            }
            await setNotification(db, event.device.uuid, event.subdev_addr, config, state)
          } else {
            newMsg.payload = {
              type: 'INFO',
              reason: `Сброс состояния "${notification.state_description}"`,
              source: `${event.device.uuid}:${event.subdev_addr}`,
              source_type: 'HARDWARE',
              error_code: notification.error_code
            }
            await unsetNotification(db, script, event.device.uuid, event.subdev_addr, state)
          }
          node.send(newMsg)
        }

      } catch (err) {
        log.error(`Error handling user defined notification from device event (${JSON.stringify(event)}): ${err.message}`)
      }
    })

    node.on('close', done => db.quit(done))
  }

  RED.nodes.registerType('skd-user-notification', userNotification)
}
