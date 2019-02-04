const redis = require('redis')
const config = require('config')
const intel = require('intel')

const mainDb = redis.createClient(config.redis_main)
const configDb = redis.createClient(config.redis_config)
const log = intel.getLogger('EXECUTOR.HW_HANDLER')

mainDb.on('error', err => { log.error(`Main db error: ${err}`) })
configDb.on('error', err => { log.error(`Config db error: ${err}`) })

function getDeviceAccessPoint(controller, devAddr, subdevAddr) {
  return new Promise(resolve => {
    configDb.scan('0', match, `device:${config.serial}:${event.dev_addr}:*`, (err, results) => {
      if (err) {
        throw new Error(`Error scanning redis: ${err}`)
      }

      if (results.length) {
        if (results.length > 1) {
          this.log_.warn(`More than one device found on controller ${controller} with the same address ${devAddr}`)
        }
      } else {
        this.log_.warn(`Device ${controller}:${devAddr} was not found in db!`)
        resolve(null)
      }
    })
  }).then(key => {
    if (key === null) {
      return null
    }

    return new Promise(resolve => {
      configDb.get(key, (err, res) => {
        if (err) { throw new Error(`Error getting device ${controller}:${devAddr} UUID from redis: ${err}`) }

        resolve(res)
      })
    })
  }).then(uuid => {
    if (uuid === null) {
      return null
    }

    return new Promise(resolve => {
      configDb.hget(`device:subdev:${subdevAddr}:${uuid}`, (err, res) => {
        if (err) { throw new Error(`Error getting access point for subdevice ${subdevAddr} of device ${uuid}: ${err}`) }

        resolve(res)
      })
    })
  })
}

class HwHandler {
  constructor(requestId, mqttClient) {
    this.requestId_ = requestId
    this.mqttClient_ = mqttClient
    this.log_ = intel.getLogger(`EXECUTOR.HW_HANDLER.${requestId}`)
  }

  get request_id() { return this.requestId_ }

  onEvent(event) {
    try {
      if (event.subdevice_type === 'reader' && event.type === 'card_read') {
        // Get access point

        
      }
    } catch (err) {
      this.log_.error(`Error handling hardware event: ${err.message}`)
    }
  }
}

module.exports = HwHandler
