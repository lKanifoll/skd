/**
 * Access profile model
 * @module nosql/access-profile
 * @see AccessProfileModel
 * @see module:nosql/access-profile
 * @see module:nosql/access-point
 */
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const path = require('path')
const uuid = require('uuid/v1')
const Util = require(path.join(__dirname, './util'))

const log = intel.getLogger('SERVER.MODEL.ACCESS_PROFILE')
const db = redis.createClient(config.redis_main)

db.on('error', err => { log.error(`Redis error: ${err}`) })

/**
 * Class AccessProfileModel represents access profile redis model
 * @alias AccessProfileModel
 */
class AccessProfileModel {
  /**
   * @typedef AccessProfileModel.AccessProfileParameters
   * @type {object}
   * @property {string} uuid
   * @property {string} name
   * @property {string[]} access_points - array of profile's access points
   */

   /**
    * Read all access profiles from redis
    * @return {Promise<AccessProfileModel[]>} promise with array of model instances or error
    */
   static readAll() {
     return Util.scanModels(db, `access_profile:`, AccessProfileModel, 'access_profile')
      .then(profiles => {
        const promises = []
        profiles.forEach(profile => {
          promises.push(profile.readAccessPoints())
        })
        return Promise.all()
      })
   }

   /**
    * Read access point with specified UUID
    * @param  {string} uuid
    * @return {Promise<AccessProfileModel|null>}      promise with access point model instance or null
    */
   static findById(uuid) {
     return Util.readModel(db, `access_profile:${uuid}`)
   }

   /**
    * Creates new AccessProfileModel instance
    * @param {AccessProfileModel.AccessProfileParameters} data - parameters
    */
  constructor(data) {
    if (data) {
      this.data_ = data
    } else {
      this.data_.uuid = uuid()
      this.data_.name = 'access profile'
      this.access_points_ = []
    }
  }

  get uuid() { return this.data_.uuid }
  get name() { return this.data_.name }
  get access_points() { return this.access_points_ }

  create() {
    return new Promise((resolve, reject) => {
      db.hexists(`access_profile:${this.uuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error checking access profile ${this.uuid} for existance ${err}`))
        } else {
          if (res === '0') {
            resolve()
          } else {
            reject(new RequestError(409, `Access profile ${this.uuid} already exists`))
          }
        }
      })
    })
    .then(() => {
      return this.record()
    })
  }

  record() {
    return new Promise((resolve, reject) => {
      const multi = db.multi()
      multi.hmset(`access_profile:${this.uuid}`, this.data_, err => {
        if (err) {
          log.error(`Error recording access profile ${this.uuid}: ${err}`)
          // reject(new Error(`Error recording access profile ${this.uuid}: ${err}`))
        }
      })
      multi.del(`access_profile_points_${this.uuid}`, this.data_, err => {
        if (err) { log.error(`Error deleting profile access points`) }
      })
      this.access_points.forEach(point => {
        multi.sadd(`access_profile_points_${this.uuid}`, point, err => {
          if (err) { log.error(`Error recording access profile ${this.uuid} access points: ${err}`) }
        })
      })
    })
  }

  /**
   * Get JSON representation of AccessProfileModel instance
   * @return {AccessProfileModel.AccessProfileParameters} - JSON representation of model instance
   */
  json() {
    return this.data_
  }

  /**
  * Read attached access points
  * @private
  */
  readAccessPoints() {
    return new Promise((resolve, reject) => {
      db.smembers(`access_profile_points:${this.uuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error reading access profile ${this.uuid} attached access points`))
        } else {
          this.access_points_ = res
          resolve()
        }
      })
    })
  }
}

module.exports = AccessProfileModel
