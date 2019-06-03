const redis = require('redis')

function findDeviceByAddr(db, controller, devAddr, log) {
  return new Promise((resolve, reject) => {
    db.get(`device_search:${this.config_.serial}:${devAddr}`, (err, res) => {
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

function setSubdeviceStatus(db, uuid, subdevAddr, status) {
  if (status === 'OK') {
    return new Promise((resolve, reject) => {
      db.hdel(`device_subdev:${uuid}:${subdevAddr}`, 'error_status', err => {
        if (err) { return reject(new Error(`Error deleting error status from ${uuid}:${subdevAddr}: ${err}`)) }
        resolve()
      })
    })
  } else {
    return new Promise((resolve, reject) => {
      db.hset(`device_subdev:${uuid}:${subdevAddr}`, 'error_status', status, err => {
        if (err) { return reject(new Error(`Error setting error status to ${uuid}:${subdevAddr}: ${err}`)) }
        resolve()
      })
    })
  }
}

module.exports = function(RED) {
  function devicesStatus(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.DEVICES_STATUS')
    const config = node.context().global.skdConfig
    const db = redis.createClient(config.redis_config)
    db.on('error', err => {
      log.error(`Redis error: ${err}`)
    })

    node.on('input', msg => {
      log.debug(`New device status: ${JSON.stringify(msg.payload)}`)

      findDeviceByAddr(db, config.controller, msg.payload.device_addr, log)
        .then(uuid => {
          return setSubdeviceStatus(db, uuid, msg.payload.subdev_addr, msg.payload.status)
        })
        .catch(err => {
          log.error(`Error setting subdevice ${msg.device_addr}:${msg.subdevice_addr} status: ${err.message}`)
        })
    })

    node.on('close', () => {
      db.quit()
    })
  }

  RED.nodes.registerType('skd-devices-status', devicesStatus)
}
