const redis = require('redis')
const config = require('config')
const intel = require('intel')
const path = require('path')
const Util = require(path.join(__dirname, './util'))

const mainDb = redis.createClient(config.redis_main)
const configDb = redis.createClient(config.redis_config)
const log = intel.getLogger('EXECUTOR.HANDLER.HW')
const accessTopic = '/' + config.serial + config.access_events_topic

mainDb.on('error', err => { log.error(`Main db error: ${err}`) })
configDb.on('error', err => { log.error(`Config db error: ${err}`) })

class HwHandler {
  constructor(requestId, mqttClient) {
    this.requestId_ = requestId
    this.mqttClient_ = mqttClient
    this.log_ = intel.getLogger(`EXECUTOR.HANDLER.HW${requestId}`)
    this.accessPoint_ = null
    this.activeReader_ = null
  }

  get request_id() { return this.requestId_ }

  get access_point() { return this.accessPoint_ }

  get active_reader() { return this.activeReader_ }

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
    this.log_.debug(`Handling CARD READ event for card ${event.data} on ${event.device_addr}:${event.subdev_addr}`)
    // Get access point and user UUIDs
    const [deviceUuid, user] = await Promise.all([
      this.getDeviceAccessPoint(config.serial, event.device_addr, event.subdev_addr),
      this.getCardUser(event.data)
    ])

    this.activeReader_ = {
      device_uuid: deviceUuid,
      device_addr: event.device_addr,
      subdev_addr: event.subdev_addr
    }

    let ok = true
    if (!user) {
      this.log_.warn(`Access request for card ${event.data} with no user`)
      ok = false
    }
    if (!this.accessPoint_) {
      this.log_.warn(`Reader ${config.serial}:${event.device_addr}:${event.subdev_addr} with no access point activated!`)
      ok = false
    }

    if (ok) {
      this.log_.debug(`Got access creds: ${this.accessPoint_.uuid} (${this.accessPoint_.name}), ${user.uuid} (${user.name})`)
      let from = '', to = ''
      const active = `${deviceUuid}:${event.subdev_addr}`
      if (this.accessPoint_.side_a_reader === active) {
        from = this.accessPoint_.side_a_terra
        to = this.accessPoint_.side_b_terra
      } else {
        from = this.accessPoint_.side_b_terra
        to = this.accessPoint_.side_a_terra
      }
      const accessRequest = {
        req_id: this.requestId_,
        timestamp: new Date().getTime(),
        type: 'ACCESS REQUEST',
        category: 'REQUEST',
        reason: `Событие оборудования "${event.type}"`,
        user_uuid: user.uuid,
        user_name: user.name,
        card_code: event.data,
        from: from,
        to: to,
        access_point_uuid: this.accessPoint_.uuid,
        access_point_name: `ТП "${this.accessPoint_.name}"`
      }
      this.mqttClient_.publish(accessTopic, JSON.stringify(accessRequest))
    }
  }

  findDeviceByAddr(controller, devAddr) {
    return new Promise((resolve, reject) => {
      configDb.get(`device_search:${config.serial}:${devAddr}`, (err, res) => {
        if (err) { reject(new Error(`Error getting device ${controller}:${devAddr}: ${err}`)); return }

        if (res) {
          resolve(res)
        } else {
          this.log_.warn(`Device ${controller}:${devAddr} was not found in db!`)
          resolve(null)
        }
      })
    })
  }

  async getAccessPoint(devUuid, subdevAddr) {
    const uuid = await new Promise(resolve => {
      configDb.hget(`device_subdev:${devUuid}:${subdevAddr}`, 'access_point', (err, res) => {
        if (err) { throw new Error(`Error getting access point for subdevice ${subdevAddr} of device ${devUuid}: ${err}`) }
        resolve(res)
      })
    })

    if (!uuid) { return null }

    this.accessPoint_ = await new Promise(resolve => {
      mainDb.hgetall(`access_point:${uuid}`, (err, res) => {
        if (err) { throw new Error(`Error getting access point ${uuid} name: ${err}`) }
        res.subdevices = []
        Object.keys(res).forEach(key => {
          if (key.includes('subdevice:')) {
            const [device, address] = res[key].split(':', 2)
            res.subdevices.push({ device: device, address: address })
            delete res[key]
          }
        })
        resolve(res)
      })
    })

    return this.accessPoint_
  }

  async getDeviceAccessPoint(controller, devAddr, subdevAddr) {
    const uuid = await this.findDeviceByAddr(controller, devAddr)
    if (uuid === null) { return null }

    await this.getAccessPoint(uuid, subdevAddr)
    return uuid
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
