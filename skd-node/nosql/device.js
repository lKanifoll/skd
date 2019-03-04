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
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const RequestError = require(path.join(__dirname, '../util/request-error'))

const log = intel.getLogger('REST.MODEL.DEVICE')
const db = redis.createClient(config.redis_config)
const replica = redis.createClient(config.redis_replica)
db.on('error', err => log.error(`Redis error: ${err}`))
replica.on('error', err => log.error(`Redis replication error: ${err}`))

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
  replica.quit()
})

class SubdeviceModel {
  static async readAll(deviceUuid) {
    const models = await Util.listModels(db, `device_subdevs_all:${deviceUuid}`, `device_subdev:${deviceUuid}:`, SubdeviceModel, 'subdevice')
    models.forEach(model => { model.device = deviceUuid })
    return models
  }

  static async findByAddr(deviceUuid, address) {
    const model = await Util.readModel(db, `device_subdev:${deviceUuid}:${address}`)
    if (model) { model.device = deviceUuid }
    return model
  }

  constructor(data, device) {
    this.data_ = data
    this.deviceUuid_ = ''
    if (device) {
      this.deviceUuid_ = device
    }
  }

  get access_point() { return this.data_.access_point }

  set device(uuid) { this.deviceUuid_ = uuid }

  get address() { return this.data_.address }

  set access_point(uuid) { this.data_.access_point = uuid }

  isUpdateValid(other) {
    for (let key of Object.keys(this.data_)) {
      if (key === 'name') { continue }
      if (this.data_[key] !== other.data_[key]) { return false }
    }

    return true
  }

  record(multi) {
    multi.hmset(`device_subdev:${this.deviceUuid_}:${this.address}`, this.data_, err => {
      if (err) { log.error(`Error writing subdevice ${this.deviceUuid_}:${this.data_.address}: ${err}`) }
    })
  }

  json() {
    return this.data_
  }
}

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
  static async readAll() {
    const models = await Util.listModels(db, 'devices_all', 'device:', DeviceModel, 'device')
    await Promise.all(models.map(model => model.readSubdevices()))
    return models
  }

  /**
   * Find device by UUID
   * @param  {string} uuid - device UUID
   * @return {Promise<DeviceModel|null>}      promise with found device, null or error
   */
  static async findById(uuid) {
    const model = await Util.readModel(db, `device:${uuid}`, DeviceModel, 'device')
    if (model) {
      await model.readSubdevices()
    }

    return model
  }

  /**
   * Constructs DeviceModel object
   * @param {DeviceModel.DeviceParameters} data - device parameters
   */
  constructor(data) {
    if (data) {
      this.data_ = data
      if (data.subdevices) {
        if (typeof data.subdevices === 'Object') {
          this.subdevices_ = data.subdevices.map(subdev => new SubdeviceModel(subdev, data.uuid))
        }
        delete this.data_.subdevices
      } else {
        this.subdevices_ = []
      }
    } else {
      /**
       * Raw device data
       * @private
       * @type {DeviceModel.DeviceParameters}
       */
      this.data_ = {
        uuid: uuid(),
        name: '',
        controller: null,
        address: null
      }
      this.subdevices_ = []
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

  /** @type {string} */
  get name() { return this.data_.name }

  /**
   * Attached access point UUID
   * @see module:nosql/access_point~AccessPointModel
   * @type {string}
   */
  get access_point() { return this.data_.access_point }

  async readSubdevices() {
    this.subdevices_ = await SubdeviceModel.readAll(this.data_.uuid)
  }

  /**
   * Update device with new data
   * @param  {DeviceModel.DeviceParameters} data - updated parameters
   * @return {Promise}      empty promise or error
   */
  async update(data) {
    if (this.address !== data.address) {
      throw new RequestError(400, `Error updating device ${this.uuid}: Address can't be changed from this API`)
    }

    this.data_.name = data.name
    const subdevs = data.subdevices.map(subdev => new SubdeviceModel(subdev, data.uuid))
    for (let i = 0; i < this.subdevices_.length; ++i) {
      if (!subdevs[i] || !this.subdevices_[i].isUpdateValid(subdevs[i])) {
        throw new RequestError(400, `Error updating device ${this.uuid}: Can change only "name" parameter for subdevices`)
      }
    }

    this.subdevices_ = subdevs

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('device/update.lua')
      if (sha) {
        replica.evalsha(sha, 1, this.uuid, JSON.stringify(this.data_), JSON.stringify(this.subdevices_), (err, res) => {
          if (err) { reject(new Error(`Error executing delete script for device ${this.uuid}: ${err}`)); return }

          if (res) {
            resolve()
          } else {
            reject(new RequestError(404, `Device ${this.uuid} does not exist`))
          }
        })
      } else {
        reject(new Error(`'device/update.lua' script not present in db`))
      }
    })
  }

  /**
   * Record device data to db
   * @return {Promise} empty promise or error
   */
  record() {
    const multi = db.multi()

    multi.hmset(`device:${this.uuid}`, this.data_, err => {
      if (err) { log.error(`Error recording device ${this.uuid} data: ${err}`) }
    })

    this.subdevices_.forEach(subdev => { subdev.record(multi) })

    return new Promise((resolve, reject) => {
      multi.exec((err, results) => {
        if (err) {
          reject(new Error(`Error recording device ${this.uuid} data: ${err}`))
          return
        }

        for (let res of results) {
          if (res instanceof redis.RedisError) {
            reject(new Error(`Error recording device ${this.uuid} data: ${res}`))
            return
          }
        }

        resolve()
      })
    })
  }

  /**
   * Delete device from db
   * @return {Promise} empty promise or error
   */
  delete() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('device/delete.lua')
      if (sha) {
        replica.evalsha(sha, 2, this.uuid, config.serial, (err, res) => {
          if (err) { reject(new Error(`Error executing delete script for device ${this.uuid}: ${err}`)); return }

          if (res) {
            resolve()
          } else {
            reject(new RequestError(404, `Device ${this.uuid} does not exist`))
          }
        })
      } else {
        reject(new Error(`'device/delete.lua' script not present in db`))
      }
    })
  }

  /**
   * Get JSON representation of DeviceModel
   * @return {DeviceModel.DeviceParameters} raw device data
   */
  json() {
    const ret = {}
    for (let key in this.data_) {
      ret[key] = this.data_[key]
    }

    ret.subdevices = []
    this.subdevices_.forEach(subdev => {
      ret.subdevices.push(subdev.json())
    })

    return ret
  }
}

module.exports = DeviceModel
