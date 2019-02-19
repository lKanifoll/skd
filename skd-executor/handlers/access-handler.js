const intel = require('intel')
const config = require('config')
const redis = require('redis')

const log = intel.getLogger('EXECUTOR.HANDLER.ACCESS')
const hwCommandsTopic = '/' + config.serial + config.hardware_commands_topic

const mainDb = redis.createClient(config.redis_main)
const configDb = redis.createClient(config.redis_config)
mainDb.on('error', err => { log.error(`Redis main db error ${err}`) })
configDb.on('error', err => { log.error(`Redis config db error ${err}`) })

class AccessHandler {
  constructor(hwHandler, mqttClient, removeHandlerCb) {
    this.hwHandler_ = hwHandler
    this.mqttClient_ = mqttClient
    this.removeHandlerCb_ = removeHandlerCb
    this.log_ = intel.getLogger(`EXECUTOR.HANDLER.ACCESS.${this.hwHandler_.request_id}`)
    this.subdevices_ = []
  }

  async onEvent(event) {
    try {
      switch (event.type) {
        case 'ACCESS GRANTED':
        this.log_.info(`Opening access point ${event.access_point_uuid} (${event.access_point_name})`)
        await this.onAccessGranted()
        break
        case 'ACCESS DENIED':
        this.log_.warn(`Permission denied on access point ${event.access_point_uuid}`)
        await this.onAccessDenied()
        break
        default:
        this.log_.warn(`Unexpected access command ${event.type}`)
        return
      }
    } catch (err) {
      this.log_.error(`Error handling access command ${event.type}: ${err.message}`)
    }

    this.removeHandlerCb_(event.req_id)
  }

  async onAccessGranted() {
    const ap = this.hwHandler_.access_point
    this.subdevices_ = await this.readSubdevicesData(ap.subdevices)

    this.subdevices_.forEach(sub => {
      if (sub.type !== 'lock') { return }

      const command = {
        req_id: this.hwHandler_.request_id,
        device_uuid: sub.device_uuid,
        device_addr: sub.device_address,
        subdev_addr: sub.address,
        type: 'OPEN'
      }

      const message = JSON.stringify(command)
      this.log_.debug(`Sending hardware command on ACCESS GRANTED: ${message}`)
      this.mqttClient_.publish(hwCommandsTopic, message)
    })

    setTimeout(() => { this.onCloseTimeout() }, 3000)

    // Set reader light
    const reader = this.hwHandler_.active_reader
    if (reader !== null) {
      const command = {
        req_id: this.hwHandler_.request_id,
        device_uuid: reader.device_uuid,
        device_addr: reader.device_addr,
        subdev_addr: reader.subdev_addr,
        type: 'GREEN LED ON'
      }

      const message = JSON.stringify(command)
      this.log_.debug(`Sending hardware command on ACCESS GRANTED: ${message}`)
      this.mqttClient_.publish(hwCommandsTopic, message)
    } else {
      this.log_.warn(`No active reader to show ACCESS GRANTED command`)
    }
  }

  onCloseTimeout() {
    this.subdevices_.forEach(sub => {
      if (sub.type !== 'lock') { return }

      const command = {
        req_id: this.hwHandler_.request_id,
        device_uuid: sub.device_uuid,
        device_addr: sub.device_address,
        subdev_addr: sub.address,
        type: 'CLOSE'
      }

      const message = JSON.stringify(command)
      this.log_.debug(`Sending hardware command on close timer: ${message}`)
      this.mqttClient_.publish(hwCommandsTopic, message)
    })

    // Set reader light
    const reader = this.hwHandler_.active_reader
    if (reader !== null) {
      const command = {
        req_id: this.hwHandler_.request_id,
        device_uuid: reader.device_uuid,
        device_addr: reader.device_addr,
        subdev_addr: reader.subdev_addr,
        type: 'RED LED ON'
      }

      const message = JSON.stringify(command)
      this.log_.debug(`Sending hardware command on close timer: ${message}`)
      this.mqttClient_.publish(hwCommandsTopic, message)
    }
  }

  onAccessDenied() {
    // Set reader light
    const reader = this.hwHandler_.active_reader
    if (reader !== null) {
      const command = {
        req_id: this.hwHandler_.request_id,
        device_uuid: reader.device_uuid,
        device_addr: reader.device_addr,
        subdev_addr: reader.subdev_addr,
        type: 'RED LED ON'
      }

      const message = JSON.stringify(command)
      this.log_.debug(`Sending hardware command on ACCESS DENIED: ${message}`)
      this.mqttClient_.publish(hwCommandsTopic, message)
    } else {
      this.log_.warn(`No active reader to show ACCESS DENIED command`)
    }
  }

  readSubdevicesData(subdevices) {
    const multi = configDb.multi()
    subdevices.forEach(subdevice => {
      multi.hmget(`device_subdev:${subdevice.device}:${subdevice.address}`, 'address', 'type', err => {
        if (err) { this.log_.error(`Error getting device ${subdevice.device} subdevice ${subdevice.address} data: ${err}`) }
      })
      multi.hmget(`device:${subdevice.device}`, 'uuid', 'address', err => {
        if (err) { this.log_.error(`Error getting device ${subdevice.device} address: ${err}`) }
      })
    })

    return new Promise((resolve, reject) => {
      const ret = []
      multi.exec((err, results) => {
        if (err) { reject(new Error(`Error getting subdevices data: ${err}`)); return }

        if (!results.length) { resolve(ret); return }

        for (let i = 0; i < results.length; i += 2) {
          if (results[i] instanceof redis.RedisError) {
            throw new Error(`Error getting subdevice data: ${results[i]}`)
          }
          if (results[i+1] instanceof redis.RedisError) {
            throw new Error(`Error getting device address: ${results[i+1]}`)
          }

          const subdevice = {
            address: results[i][0],
            type: results[i][1],
            device_uuid: results[i+1][0],
            device_address: results[i+1][1]
          }
          ret.push(subdevice)
        }

        resolve(ret)
      })
    })
  }

}

module.exports = AccessHandler
