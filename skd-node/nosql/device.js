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

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
})

/**
 * Class DeviceModel represents device
 * @alias DeviceModel
 */
class DeviceModel {
  /**
   * @typedef DeviceModel.DeviceParameters
   * @type {Object}
   * @property {string} controller   - device host controller serial number
   * @property {string} address      - device address on host controller bus
   * @property {string} type
   * @property {string} access_point - access point UUID to which device attached or empty string
   */

  /**
   * Audit events object type
   * @type {string}
   * @readonly
   */
  static get TYPE() { return 'devices' }

  /**
   * Read all devices from configuration database
   * @return {Promise<DeviceModel[]>} promise with array of devices or error
   */
  static readAll() {
    return Util.scanModels(db, 'device:', DeviceModel, 'device')
  }

  /**
   * Find device by UUID
   * @param  {string} uuid - device UUID
   * @return {Promise<DeviceModel|null>}      promise with found device, null or error
   */
  static findById(uuid) {
    return Util.readModel(db, `device:${uuid}`, DeviceModel, 'device')
  }

  /**
   * Constructs DeviceModel object
   * @param {DeviceModel.DeviceParameters} data - device parameters
   */
  constructor(data) {
    if (data) { this.data_ = data }
    else {
      /**
       * Raw device data
       * @private
       * @type {DeviceModel.DeviceParameters}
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

  /** @type {string} */
  get name() { return this.data_.name }

  /**
   * Attached access point UUID
   * @see module:nosql/access_point~AccessPointModel
   * @type {string}
   */
  get access_point() { return this.data_.access_point }

  /**
   * Update device with new data
   * @param  {DeviceModel.DeviceParameters} data - updated parameters
   * @return {Promise}      empty promise or error
   */
  update(data) {
    this.data_ = data
    return this.record()
  }

  /**
   * Record device data to db
   * @return {Promise} empty promise or error
   */
  record() {
    return new Promise((resolve, reject) => {
      db.hmset(`device:${this.uuid}`, this.data_, err => {
        if (err) { reject(new Error(`Error recording device data: ${err}`)) }
        else { resolve() }
      })
    })
  }

  /**
   * Delete device from db
   * @return {Promise} empty promise or error
   */
  delete() {
    return new Promise((resolve, reject) => {
      db.del(`device:${this.uuid}`, err => {
        if (err) { reject(new Error(err)) }
        else { resolve() }
      })
    })
  }

  /**
   * Get JSON representation of DeviceModel
   * @return {DeviceModel.DeviceParameters} raw device data
   */
  json() {
    return this.data_
  }
}

module.exports = DeviceModel
