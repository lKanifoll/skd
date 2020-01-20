const redis = require('redis')

function recordSubdeviceState(db, uuid, addr, config, state) {
  const id = `device_subdev:${uuid}:${addr}`
  return new Promise((resolve, reject) => {
    const multi = db.multi()
    multi.select(config.redis_config.db)
    multi.hset(id, 'state', state)
    multi.lrem('devices_have_notifications', 1, uuid)
    if (state) { multi.rpush('devices_have_notifications', uuid) }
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

module.exports = function(RED) {
  function userNotification(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.USER_NOTIFICATION')
    const config = node.context().global.skdConfig

    const db = redis.createClient(config.redis_main.db)
    db.on('error', err => log.error(`Redis error: ${err}`))

    node.on('input', async msg => {
      const event = msg.payload
      try {
        if (!event.device || !event.subdevice || !event.subdevice.notification) { return }

        // Record  state
        const state = event.data.state ? 1 : 0
        if (!('state' in event.subdevice)) {
          await recordSubdeviceState(db, event.device.uuid, event.subdev_addr, config, state)
          return
        }

        // Create notification
        if (event.subdevice.state != state) {
          const notification = await readNotification(db, event.subdevice.notification)
          if (state != 0) {
            msg.payload = {
              type: notification.sensor_type === 'NC' ? notification.notification_type : 'INFO',
              reason: `Переход в состояние "${notification.state_description}"`,
              source: `${event.device.uuid}:${event.subdev_addr}`,
              source_type: 'HARDWARE',
              error_code: notification.error_code
            }
          } else {
            msg.payload = {
              type: notification.sensor_type === 'NC' ? 'INFO' : notification.notification_type,
              reason: `Сброс состояния "${notification.state_description}"`,
              source: `${event.device.uuid}:${event.subdev_addr}`,
              source_type: 'HARDWARE',
              error_code: notification.error_code
            }
          }
          node.send(msg)
          await recordSubdeviceState(db, event.device.uuid, event.subdev_addr, config, state)
        }

      } catch (err) {
        log.error(`Error handling user defined notification from device event (${JSON.stringify(event)}): ${err.message}`)
      }
    })

    node.on('close', done => db.quit(done))
  }

  RED.nodes.registerType('skd-user-notification', userNotification)
}
