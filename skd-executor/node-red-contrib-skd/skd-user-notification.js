const redis = require('redis')

function recordSubdeviceState(db, id, config, state) {
  return new Promise((resolve, reject) => {
    const multi = db.multi()
    multi.select(config.redis_config.db)
    multi.hset(id, 'state', state)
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
        if (!event.subdevice.state) {
          await recordSubdeviceState(db, `device_subdev:${event.device.uuid}:${event.subdev_addr}`, config, event.data.state)
          return
        }

        // Create notification
        if (event.subdevice.state != event.data.state) {
          const notification = await readNotification(db, event.subdevice.notification)
          if (event.data.state != 0) {
            msg.payload = {
              type: notification.signal_up_notification_type,
              reason: notification.signal_up_notification_reason,
              source: `${event.device.uuid}:${event.subdev_addr}`,
              source_type: 'HARDWARE'
            }
          } else {
            msg.payload = {
              type: notification.signal_down_notification_type,
              reason: notification.signal_down_notification_reason,
              source: `${event.device.uuid}:${event.subdev_addr}`,
              source_type: 'HARDWARE'
            }
          }
          node.send(msg)
          await recordSubdeviceState(db, `device_subdev:${event.device.uuid}:${event.subdev_addr}`, config, event.data.state)
        }

      } catch (err) {
        log.error(`Error handling user defined notification from device event (${JSON.stringify(event)}): ${err.message}`)
      }
    })

    node.on('close', done => db.quit(done))
  }

  RED.nodes.registerType('skd-user-notification', userNotification)
}
