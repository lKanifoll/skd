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

function setSubdeviceStatus(db, script, uuid, subdevAddr, status, description) {
  if (status === 'OK') {
    if (!script) { return Promise.reject(new Error(`Script 'remove-error-status' was not loaded!`)) }

    return new Promise((resolve, reject) => {
      db.evalsha(script, 2, uuid, subdevAddr, err => {
        if (err) { return reject(new Error(`Error removing error status from ${uuid}:${subdevAddr}: ${err}`)) }
        resolve()
      })
    })
  } else {
    const multi = db.multi()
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
    const LuaLoader = node.context().global.LuaLoader
    const script = LuaLoader.getScriptSha('remove-error-status.lua')
    const client = mqtt.connect(config.mqtt_server)
    const controller = config.serial
    const updateStateTopic = `/${controller}${config.sensor_state_update_topic}`

    const db = redis.createClient(config.redis_config)
    db.on('error', err => log.critical(`Redis error: ${err}`))

    node.on('close', () => db.quit())

    node.on('input', msg => {
      log.debug(`New device status: ${JSON.stringify(msg.payload)}`)

      const {device_addr, status, description, subdev_addr, subdevice: { access_point, type: subdev_type }, type } = { ...msg.payload }
      findDeviceByAddr(db, controller, device_addr, log)
        .then(uuid => {
          if (uuid) {
            return setSubdeviceStatus(db, script, uuid, subdev_addr, status, description)
          }
        })
        .catch(err => {
          log.error(`Error setting subdevice ${device_addr}:${msg.payload.subdev_addr} status: ${err.message}`)
        })

      if(subdev_type !== 'tamper' && subdev_type !== 'link'){
        const topic = '/' + controller + config.failure_events_topic
        client.publish(topic, JSON.stringify({ subdev_addr, description, access_point}), { qos: 2 })
      }

      const message = { device_addr, subdev_addr, status, controller, subdev_type, type }
      log.debug(`New device status: ${JSON.stringify(message)}`)
      client.publish(updateStateTopic, JSON.stringify(message), { qos: 2 })

      node.send(msg)
    })

    // Send devices status request command at startup
    client.on('connect', () => {
      client.publish('/' + config.serial + config.hardware_commands_topic, JSON.stringify({ type: 'STATUS' }), { qos: 2 }, err => {
        if (err) { return log.error(`Error sending devices status request: ${err.message}`) }
        log.debug(`Successfully sent devices status request`)
      })
    })
    client.on('error', err => {
      log.error(`MQTT error: ${err.message}`)
    })
  }

  RED.nodes.registerType('skd-devices-status', devicesStatus)
}
