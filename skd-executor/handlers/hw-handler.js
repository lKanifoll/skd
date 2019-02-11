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
      if (event.type === 'CARD READ' && event.subdev_type === 'reader') {
        await this.onCardRead(event)
      }
    } catch (err) {
      this.log_.error(`Error handling hardware event: ${err.message}`)
    }
  }

  async onCardRead(event) {
    this.log_.debug('Handling CARD READ event')
    // Get access point and user UUIDs
    const [ap, user] = await Promise.all([
      this.getDeviceAccessPoint(config.serial, event.device_addr, event.subdev_addr),
      this.getCardUser(event.data)
    ])

    let ok = true
    if (!user) {
      this.log_.warn(`Access request for card ${event.data} with no user`)
      ok = false
    }
    if (!ap) {
      this.log_.warn(`Reader ${config.serial}:${event.device_addr}:${event.subdev_addr} with no access point activated!`)
      ok = false
    }

    if (ok) {
      this.log_.debug(`Got access creds: ${ap.uuid} (${ap.name}), ${user.uuid} (${user.name})`)
      const accessRequest = {
        req_id: this.requestId_,
        timestamp: Math.floor(new Date()/1000),
        type: 'ACCESS REQUEST',
        user_uuid: user.uuid,
        user_name: user.name,
        card_code: event.data,
        access_point_uuid: ap.uuid,
        access_point_name: `ТП "${ap.name}"`
      }
      this.mqttClient_.publish(accessTopic, JSON.stringify(accessRequest))
    }
  }

  findDeviceKeyByAddr(controller, devAddr) {
    return new Promise(resolve => {
      configDb.scan('0', 'match', `device_search:${config.serial}:${devAddr}:*`, (err, results) => {
        if (err) {
          throw new Error(`Error scanning redis: ${err}`)
        }

        const found = results[1]
        if (found.length) {
          if (found.length > 1) {
            this.log_.warn(`More than one device found on controller ${controller} with the same address ${devAddr}: ${JSON.stringify(found)}`)
          }
          resolve(results[1][0])
        } else {
          this.log_.warn(`Device ${controller}:${devAddr} was not found in db: ${JSON.stringify(results)}!`)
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

  async getAccessPoint(devUuid, subdevAddr) {
    const ret = { uuid: '', name: '' }
    ret.uuid = await new Promise(resolve => {
      configDb.hget(`device_subdev:${devUuid}:${subdevAddr}`, 'access_point', (err, res) => {
        if (err) { throw new Error(`Error getting access point for subdevice ${subdevAddr} of device ${devUuid}: ${err}`) }
        resolve(res)
      })
    })

    if (!ret.uuid) { return null }

    ret.name = await new Promise(resolve => {
      mainDb.hget(`access_point:${ret.uuid}`, 'name', (err, res) => {
        if (err) { throw new Error(`Error getting access point ${ret.uuid} name: ${err}`) }
        resolve(res)
      })
    })

    return ret
  }

  async getDeviceAccessPoint(controller, devAddr, subdevAddr) {
    const key = await this.findDeviceKeyByAddr(controller, devAddr)
    if (key === null) { return null }

    const uuid = await this.getDeviceId(key)
    if (uuid === null) { return null }

    return this.getAccessPoint(uuid, subdevAddr)
  }

  async getCardUser(code) {
    const ret = { uuid: '', name: '' }
    ret.uuid = await new Promise((resolve, reject) => {
      mainDb.hget(`card:${code}`, 'user_uuid', (err, res) => {
        if (err) { reject(new Error(`Error getting user_uuid from redis: ${err}`)) }
        else {
          resolve(res)
        }
      })
    })

    if (!ret.uuid) { return null }

    // Get user full name
    log.debug(`Getting user ${ret.uuid} full name`)
    ret.name = await new Promise(resolve => {
      const multi = mainDb.multi()
      const key = `staff:${ret.uuid}`
      const array = ['surname', 'name', 'second_name']
      array.forEach(tag => {
        multi.hget(key, tag, err => {
          if (err) { log.error(`Error getting user ${ret.uuid} ${tag}: ${err}`) }
        })
      })

      multi.exec((err, results) => {
        if (err) { throw new Error(`Error getting user ${ret.uuid} full name: ${err}`) }

        for (let res of results) {
          if (res instanceof redis.RedisError) {
            throw new Error(`Error getting user ${ret.uuid} full name: ${res}`)
          }
        }

        resolve(`${results[0]} ${results[1]} ${results[2]}`)
      })
    })

    return ret
  }
}

module.exports = HwHandler
