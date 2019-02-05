const redis = require('redis')
const config = require('config')
const intel = require('intel')

const mainDb = redis.createClient(config.redis_main)
const configDb = redis.createClient(config.redis_config)
const log = intel.getLogger('EXECUTOR.HW_HANDLER')
const accessTopic = '/' + config.serial + config.access_events_topic

mainDb.on('error', err => { log.error(`Main db error: ${err}`) })
configDb.on('error', err => { log.error(`Config db error: ${err}`) })

class HwHandler {
  constructor(requestId, mqttClient) {
    this.requestId_ = requestId
    this.mqttClient_ = mqttClient
    this.log_ = intel.getLogger(`EXECUTOR.HW_HANDLER.${requestId}`)
  }

  get request_id() { return this.requestId_ }

  async onEvent(event) {
    try {
      if (event.type === '' && event.subdev_type === 'reader' && event.type === 'card_read') {
        await onCardRead(event)
      }
    } catch (err) {
      this.log_.error(`Error handling hardware event: ${err.message}`)
    }
  }

  async onCardRead(event) {
    const accessPoint = null
    // Get access point uuid
    const [apUuid, userUuid] = await Promise.all(getDeviceAccessPoint(config.serial, event.dev_addr, event.subdev_addr), getCardUser(event.data))

    let ok = true
    if (apUuid === null) {
      log.warn(`Reader ${config.serial}:${event.dev_addr}:${event.subdev_addr} with no access point activated!`)
      ok = false
    }
    if (userUuid === null) {
      log.warn(`Access request for card ${event.data} with no user`)
      ok = false
    }

    if (ok) {
      const accessRequest = {
        req_id: this.requestId_,
        user_uuid: userUuid,
        access_point: accessPoint
      }
      this.mqttClient_.publish(accessTopic, JSON.stringify(accessRequest))
    }
  }

  findDeviceKeyByAddr(controller, devAddr) {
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
    })
  }

  getDeviceId(key) {
    return new Promise(resolve => {
      configDb.get(key, (err, res) => {
        if (err) { throw new Error(`Error getting device ${controller}:${devAddr} UUID from redis: ${err}`) }

        resolve(res)
      })
    })
  }

  getAccessPoint(devUuid, subdevAddr) {
    return new Promise(resolve => {
      configDb.hget(`device:subdev:${subdevAddr}:${devUuid}`, 'access_point', (err, res) => {
        if (err) { throw new Error(`Error getting access point for subdevice ${subdevAddr} of device ${devUuid}: ${err}`) }

        resolve(res)
      })
    })
  }

  async getDeviceAccessPoint(controller, devAddr, subdevAddr) {
    const key = await findDeviceKeyByAddr(controller, devAddr)
    if (key === null) { return null }

    const uuid = await getDeviceId(key)
    if (uuid === null) { return null }

    return getAccessPoint(uuid, subdevAddr)
  }

  getCardUser(code) {
    return new Promise((resolve, reject) => {
      mainDb.hget(`card:${code}`, 'user_uuid', (err, res) => {
        if (err) { reject(new Error(`Error getting user_uuid from redis: ${err}`)) }
        else {
          resolve(res)
        }
      })
    })
  }
}

module.exports = HwHandler
