/**
 * Device model module
 * @module nosql/device
 * @see module:nosql/device
 * @see module:nosql/access-point
 */

const intel = require('intel')
const redis = require('redis')
const config = require('config')
const uuid = require('uuid/v1')
const path = require('path')
const Util = require(path.join(__dirname, './util'))

const log = intel.getLogger('SERVER.MODEL.DEVICE')
const db = redis.createClient(config.redis_config)
db.on('error', err => log.error(`Redis error: ${err}`))

/**
 * @class DeviceModel represents device
 */
class DeviceModel {
  /**
   * @typedef module:nosql/device~DeviceModel#DeviceParameters
   * @type {Object}
   * @property {string} controller   - device host controller serial number
   * @property {string} address      - device address on host controller bus
   * @property {string} type
   * @property {string} access_point - access point UUID to which device attached or empty string
   */

  /**
   * Read all devices from configuration database
   * @return {Promise<DeviceModel[]>} promise with array of devices or error
   */
  static readAll() {
    return new Promise((resolve, reject) => {
      let cursor = '0'
      let devices = []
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
              resolve(new DeviceModel(result))
            }
          })
        }))
      })
      return Promise.all(promises)
    })
  }

  /**
   * Find device by UUID
   * @param  {string} uuid - device UUID
   * @return {Promise<DeviceModel>}      promise with found device, null or error
   */
  static findById(uuid) {
    return new Promise((resolve, reject) => {
      db.hgetall(`device:${uuid}`, (err, result) => {
        if (err) {
          reject(`Error getting device:${this.uuid} data from redis: ${err}`)
        } else {
          if (result) { return resolve(new DeviceModel(result)) }
          else { return resolve(null)}
        }
      })
    })
  }

  /**
   * Constructs DeviceModel object
   * @param {module:nosql/device~DeviceModel#DeviceParameters} data - device parameters
   */
  constructor(data) {
    if (data) { this.data_ = data }
    else {
      /**
       * Raw device data
       * @private
       * @type {module:nosql/device~DeviceModel#DeviceParameters}
       */
      this.data_ = {
        uuid: uuid(),
        controller: null,
        address: null,
        type: null,
        access_point: ''
      }
    }
  }

  /**
   * Device UUID
   * @type {string}
   */
  get uuid() { return this.data_.uuid }

  /**
   * Attached controller serial number
   * @type {string}
   */
  get controller() { return this.data_.controller }

  /**
   * Device address
   * @type {string}
   */
  get address() { return this.data_.address }

  /**
   * @type {string}
   */
  get type() { return this.data_.type }

  /**
   * Attached access point UUID
   * @see module:nosql/access_point~AccessPointModel
   * @type {string}
   */
  get access_point() { return this.data_.access_point }

  /**
   * Get JSON representation of DeviceModel
   * @return {module:nosql/device~DeviceModel#DeviceParameters} raw device data
   */
  json() {
    return this.data_
  }
}

module.exports = DeviceModel
