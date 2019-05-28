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
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))

const log = intel.getLogger('REST.MODEL.ACCESS_POINT')
const db = redis.createClient(config.redis_main)
const replica = redis.createClient(config.redis_replica)

db.on('error', err => log.error(`Redis main db error: ${err}`))
replica.on('error', err => log.error(`Redis replica error: ${err}`))

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
  replica.quit()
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

    this.data_.side_a_apb = !!this.data_.side_a_apb
    this.data_.side_b_apb = !!this.data_.side_b_apb
    this.data_.privilege = parseInt(this.data_.privilege, 10)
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
   * Create access point in db. Rejects error if access point already exists
   * @return {Promise}  empty promise or error
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('access-point/create.lua')
      if (sha) {
        replica.evalsha(sha, 1, this.uuid, JSON.stringify(this.data_), (err, res) => {
          if (err) { reject(new Error(`Error creating access point ${this.uuid}: ${err}`)); return }
          if (res) {
            if (res === 'ok') {
              resolve()
            } else {
              reject(new RequestError(400, res[1]))
            }
          } else {
            reject(new RequestError(409, `Access point ${this.uuid} already exists`))
          }
        })
      } else {
        reject(new Error(`'access-point/create.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Update access point data
   * @param  {AccessPointModel.AccessPointParameters} data - updated parameters
   * @return {Promise}      empty promise or error
   */
  async update(data) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('access-point/update.lua')
      if (sha) {
        replica.evalsha(sha, 1, this.uuid, JSON.stringify(data), JSON.stringify(this.devices), (err, res) => {
          if (err) { reject(new Error(`Error creating access point ${this.uuid}: ${err}`)); return }
          if (res) {
            if (res === 'ok') {
              this.data_ = data
              resolve()
            } else {
              reject(new RequestError(400, res[1]))
            }
          } else {
            reject(new RequestError(409, `Access point ${this.uuid} already exists`))
          }
        })
      } else {
        reject(new Error(`'access-point/update.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Delete access point from db
   * @return {Promise} empty promise or error
   */
  async delete() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('access-point/delete.lua')
      if (sha) {
        log.warning(`Clearing devices: ${JSON.stringify(this.devices)}`)
        replica.evalsha(sha, 1, this.uuid, JSON.stringify(this.devices), (err, res) => {
          if (err) { reject(new Error(`Error creating access point ${this.uuid}: ${err}`)); return }
          if (res) {
            if (res === 'ok') {
              resolve()
            } else {
              reject(new RequestError(400, res[1]))
            }
          } else {
            reject(new RequestError(409, `Access point ${this.uuid} already exists`))
          }
        })
      } else {
        reject(new Error(`'access-point/delete.lua' sha1 was not found`))
      }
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
