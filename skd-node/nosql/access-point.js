/**
 * Device model module
 * @module nosql/access-point
 * @see module:nosql/access-point
 * @see AccessPointModel
 * @see module:nosql/device
 */

const intel = require('intel')
const redis = require('redis')
const config = require('config')
const uuid = require('uuid/v1')
const path = require('path')
const Util = require(path.join(__dirname, './util'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const AccessProfile = require(path.join(__dirname, './access-profile'))

const log = intel.getLogger('REST.MODEL.ACCESS_POINT')
const db = redis.createClient(config.redis_main)
const configDb = redis.createClient(config.redis_config)

db.on('error', err => log.error(`Redis main db error: ${err}`))
configDb.on('error', err => log.error(`Redis config db error: ${err}`))

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
  configDb.quit()
})

/**
 * Class AccessPointModel represents access point
 * @alias AccessPointModel
 */
class AccessPointModel {
  /**
   * @typedef AccessPointModel.AccessPointParameters
   * @type {Object}
   * @property {string} uuid
   * @property {string} name
   * @property {string} side_a_reader - side A reader UUID
   * @property {string} side_b_reader - side B reader UUID
   * @property {string} side_a_terra  - side A territory
   * @property {string} side_b_terra  - side B territory
   * @property {string[]} devices     - attached devices including readers
   */

   /**
    * Audit event object type
    * @type {string}
    * @readonly
    */
   static get TYPE() { return 'access_points' }

  /**
   * Read all access points from database
   * @return {Promise<AccessPointModel.AccessPointParameters[]>} - promise with array of access points or error
   */
  static readAll() {
    return Util.listModels(db, 'access_points_all', `access_point:`, AccessPointModel, 'access point')
  }

  /**
   * Find access point by UUID
   * @param  {string} uuid - UUID to search
   * @return {Promise<AccessPointModel>}      promise with found access point or null or error
   */
  static findById(uuid) {
    return Util.readModel(db, `access_point:${uuid}`, AccessPointModel, 'access point')
  }

  /**
   * Constructs new access point from AccessPointParameters. Parameters can have
   * devices array or multiple device:<UUID> fields. In second case device fields
   * will be converted to devices array
   * @param {AccessPointModel.AccessPointParameters} data - access point parameters
   */
  constructor(data) {
    this.data_ = { uuid: uuid() }

    Object.keys(data).forEach(key => { this.data_[key] = data[key] })
    if (!data.devices) {
      this.data_.devices = []
      Object.keys(this.data_).forEach(key => {
        if(key.includes('subdevice:')) {
          this.data_.devices.push(this.data_[key])
          delete this.data_[key]
        }
      })
    }
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {string} */
  get name() { return this.data_.name }

  /**
   * array of attached devices UUIDs
   * @type {string[]}
   */
  get devices() { return this.data_.devices }

  /**
   * Record access point data to db
   * @param {Object} [multi] - redis multi object
   * @return {Promise} empty promise or error
   */
  async record(multi) {
    if (!multi) { multi = db.multi() }
    await this.attachDevices()

    const args = [`access_point:${this.uuid}`]
    for (let key in this.data_) {
      if (key === 'devices') {
        this.data_[key].forEach(description => {
          const [uuid, address] = description.split(':', 2)
          args.push(`subdevice:${uuid}:${address}`, `${uuid}:${address}`)
        })
      } else {
        args.push(key, this.data_[key])
      }
    }

    // Set non-array properties
    multi.hmset(args, err => {
      if (err) { `Error recording access point ${this.uuid} data to db: ${err}` }
    })

    return new Promise((resolve, reject) => {
      // Send request pack to db
      multi.exec((err, result) => {
        if (err) {
          reject(new Error(`Error recording access point ${this.uuid} to db: ${err}`))
        } else {
          for (let res of result) {
            if (res instanceof redis.RedisError) {
              reject(new Error(`Error recording access point ${this.uuid} to db: ${res}`))
              return
            }
            resolve()
          }
        }
      })
    })
  }

  /**
   * Attach devices to access point
   * @return {Promise} empty promise or error
   */
  attachDevices() {
    const devices = this.data_.devices.slice(0)
    if (this.data_.side_a_reader) {
      devices.push(this.data_.side_a_reader)
    }
    if (this.data_.side_b_reader) {
      devices.push(this.data_.side_b_reader)
    }

    log.debug(`Attaching ${devices.length} devices`)
    if (devices.length === 0) {
      return Promise.resolve()
    }

    return new Promise((resolve, reject) => {
      const multi = configDb.multi()
      devices.forEach(key => {
        const [uuid, address] = key.split(':', 2)
        multi.hset(`device_subdev:${uuid}:${address}`, 'access_point', this.uuid, err => {
          if (err) { log.error(`Error setting device ${uuid} access point to ${this.uuid}: ${err}`) }
        })
      })

      multi.exec((err, result) => {
        if (err) {
          reject(new Error(`Error attaching devices to access point ${this.uuid}: ${err}`))
        } else {
          for (let res of result) {
            if (res instanceof redis.RedisError) {
              reject(new Error(`Error attaching devices to access point ${this.uuid}: ${res}`))
              return
            }
            resolve()
          }
        }
      })

    })
  }

  /**
   * Create access point in db. Rejects error if access point already exists
   * @return {Promise}  empty promise or error
   */
  async create() {
    await new Promise((resolve, reject) => {
      db.exists(`access_point:${this.uuid}`, (err, result) => {
        if (err) { reject(new Error(`Error testing access point ${this.uuid} for existance: ${err}`))}
        else {
          if (result === 0) {
            resolve()
          } else {
            const err = new Error(`Access point ${this.uuid} already exists`)
            err.status = 409
            reject(err)
          }
        }
      })
    })

    await this.checkDeviceCollision(this.data_.devices)

    // Add to staff list
    const multi = db.multi()
    multi.rpush('access_points_all', this.uuid, err => {
      if (err) { log.error(`Error adding access point ${this.uuid} to list: ${err}`) }
    })
    return this.record(multi)
  }

  /**
   * Detach devices
   * @return {Promise<object>} promise with redis main db multi object or error
   */
  async detachDevices() {
    const devices = this.data_.devices.slice(0)
    if (this.data_.side_a_reader) {
      devices.push(this.data_.side_a_reader)
    }
    if (this.data_.side_b_reader) {
      devices.push(this.data_.side_b_reader)
    }

    log.debug(`Detaching ${JSON.stringify(devices)}`)

    let multi = configDb.multi()
    devices.forEach(key => {
      const [uuid, address] = key.split(':', 2)
      multi.hset(`device_subdev:${uuid}:${address}`, 'access_point', '', err => {
        if (err) { log.error(`Error detaching device ${uuid} from ${this.uuid}: ${err}`) }
      })
    })

    await new Promise((resolve, reject) => {
      multi.exec((err, result) => {
        if (err) {
          reject(new Error(`Error detaching devices from access point ${this.uuid}: ${err}`))
        } else {
          for (let res of result) {
            if (res instanceof redis.RedisError) {
              reject(new Error(`Error detaching devices from access point ${this.uuid}: ${err}`))
              return
            }
          }
          resolve()
        }
      })
    })

    multi = db.multi()
    this.data_.devices.forEach(key => {
      const [uuid, address] = key.split(':', 2)
      multi.hdel(`access_point:${this.uuid}`, `subdevice:${uuid}:${address}`, err => {
        if (err) { log.error(`Error deleting access point device_subdev:${uuid}:${address} key: ${err}`) }
      })
    })

    this.data_.devices = []
    return multi
  }

  /**
   * Check devices to attach for not being attached by another access point
   * @param  {string[]} devices - array of devices UUIDs
   * @return {Promise}         empty promise or error
   */
  checkDeviceCollision(devices) {
    return new Promise((resolve, reject) => {
      const multi = configDb.multi()
      devices.forEach(key => {
        const [uuid, address] = key.split(':', 2)
        multi.hget(`device_subdev:${uuid}:${address}`, 'access_point', err => {
          if (err) { log.error(`Error checking devices collision: ${err}`) }
        })
      })
      multi.exec((err, result) => {
        if (err) {
          reject(new Error(`Error checking devices collision: ${err}`))
        } else {
          for (let res of result) {
            if (res instanceof redis.RedisError) {
              reject(new Error(`Error checking devices collision: ${res}`))
              return
            }
            if (res !== '' && res !== this.uuid) {
              reject(new RequestError(409, `Device collision with access point ${res}`))
              return
            }
          }
          resolve()
        }
      })
    })
  }

  /**
   * Update access point data
   * @param  {AccessPointModel.AccessPointParameters} data - updated parameters
   * @return {Promise}      empty promise or error
   */
  async update(data) {
    if (Util.checkArraysEqual(this.data_.devices, data.devices)
        && data.side_a_reader === data.side_b_reader
        && data.side_b_reader === data.side_b_reader) {
      await this.checkDeviceCollision(data.devices)
      this.data_ = data
      return this.record()
    } else {
      await this.checkDeviceCollision(data.devices)
      const multi = await this.detachDevices()
      this.data_ = data
      return this.record(multi)
    }
  }

  /**
   * Delete access point from db
   * @return {Promise} empty promise or error
   */
  async delete() {
    const multi = await this.detachDevices()
    multi.lrem(`access_points_all`, 1, this.uuid, err => {
      if (err) { log.error(`Error deleting access point ${this.uuid} from list: ${err}`) }
    })
    multi.del(`access_point:${this.uuid}`, err => {
      if (err) { log.error(`Error deleting access point ${this.uuid}: ${err}`) }
    })
    await AccessProfile.onAccessPointDelete(this.uuid, multi)

    return new Promise((resolve, reject) => {
      multi.exec((err, result) => {
        if (err) {
          reject(new Error(`Error deleting access point ${this.uuid} from db: ${err}`))
        } else {
          for( let res of result ) {
            if (res instanceof redis.RedisError) {
              reject(new Error(`Error deleting access point ${this.uuid} from db: ${err}`))
              return
            }
          }
          resolve()
        }
      })
    })
  }

  /**
   * Get access point JSON representation
   * @return {AccessPointModel.AccessPointParameters}
   */
  json() {
    return this.data_
  }
}

module.exports = AccessPointModel
