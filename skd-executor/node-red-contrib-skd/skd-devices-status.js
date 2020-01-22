const redis = require('redis')
const mqtt = require('mqtt')

function findDeviceByAddr(db, controller, devAddr, log) {
  return new Promise((resolve, reject) => {
    db.get(`device_search:${controller}:${devAddr}`, (err, res) => {
      if (err) { reject(new Error(`Error getting device ${controller}:${devAddr}: ${err}`)); return }

      if (res) {
        resolve(res)
      } else {
        log.warn(`Device ${controller}:${devAddr} was not found in db!`)
        resolve(null)
      }
    })
  })
}

function setSubdeviceStatus(db, uuid, subdevAddr, status, description) {
  const multi = db.multi()
  if (status === 'OK') {
    // Unset error
    multi.hdel(`device_subdev:${uuid}:${subdevAddr}`, 'error_status')
    multi.lrem('devices_have_errors', 1, uuid)

    return new Promise((resolve, reject) => {
      multi.exec(err => {
        if (err) { return reject(new Error(`Error removing error status from ${uuid}:${subdevAddr}: ${err}`)) }
        resolve()
      })
    })
  } else {
    // Set error
    multi.hset(`device_subdev:${uuid}:${subdevAddr}`, 'error_status', description)
    multi.lrem('devices_have_errors', 1, uuid)
    multi.rpush('devices_have_errors', uuid)

    return new Promise((resolve, reject) => {
      multi.exec(err => {
        if (err) { return reject(new Error(`Error setting error status to ${uuid}:${subdevAddr}: ${err}`)) }
        resolve()
      })
    })
  }
}

module.exports = function(RED) {
  function devicesStatus(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    // Initialize node
    const node = this
    const log = node.context().global.getLogger('EXECUTOR.DEVICES_STATUS')
    const config = node.context().global.skdConfig

    const db = redis.createClient(config.redis_config)
    db.on('error', err => {
      log.error(`Redis error: ${err}`)
    })

    node.on('input', msg => {
      log.debug(`New device status: ${JSON.stringify(msg.payload)}`)

      const event = { ...msg.payload }
      findDeviceByAddr(db, config.serial, msg.payload.device_addr, log)
        .then(uuid => {
          if (uuid) {
            return setSubdeviceStatus(db, uuid, event.subdev_addr, event.status, event.description)
          }
        })
        .catch(err => {
          log.error(`Error setting subdevice ${msg.payload.device_addr}:${msg.payload.subdev_addr} status: ${err.message}`)
        })

      node.send(msg)
    })

    node.on('close', () => {
      db.quit()
    })

    // Send devices status request command at startup
    const client = mqtt.connect(config.mqtt_server)
    client.on('connect', () => {
      client.publish('/' + config.serial + config.hardware_commands_topic, JSON.stringify({ type: 'STATUS' }), { qos: 2 }, err => {
        if (err) { return log.error(`Error sending devices status request: ${err.message}`) }
        log.debug(`Successfully sent devices status request`)
        client.end()
      })
    })
    client.on('error', err => {
      log.error(`MQTT error: ${err.message}`)
    })
  }

  RED.nodes.registerType('skd-devices-status', devicesStatus)
}
