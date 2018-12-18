const intel = require('intel')
const redis = require('redis')
const config = require('config')
const Util = require(path.join(__dirname, './util'))

const log = intel.getLogger('SERVER.MODEL.DEVICE')
const db = redis.createClient(config.redis_config)
db.on('error', err => log.error(`Redis error: ${err}`))

/**
 * @class DeviceModel
 * Represents device
 */
class DeviceModel {

  /**
   * Read all devices from configuration database
   * @return {Promise<array<DeviceModel>>} promise with array of devices or error
   */
  static readAll() {
    return new Promise((resolve, reject) => {
      cursor = '0'
      devices = []
      Util.scan(db, cursor, 'device:*', devices, err => {
        if (err) {
          reject(new Error(`Error scanning db for devices: ${err}`))
        } else {
          resolve(devices)
        }
      })
    }).then(devices => {
      const promises = []
      devices.forEach(id => {
        promises.push(new Promise((resolve, reject) => {
          db.hgetall(id, (err, result) => {
            if (err) {
              reject(new Error(`Error getting ${id} data: ${err}`))
            } else {
              resolve(new CardModel(result))
            }
          })
        }))
      })
      return Promise.all(promises)
    })
  }

  constructor(data) {
    if (data) { this.data_ = data }
    else { this.data_ = null }
  }
}

module.exports = DeviceModel
