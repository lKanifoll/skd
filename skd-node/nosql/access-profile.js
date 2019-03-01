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
const RequestError = require(path.join(__dirname, '../util/request-error'))

const log = intel.getLogger('REST.MODEL.ACCESS_PROFILE')
const db = redis.createClient(config.redis_main)

db.on('error', err => { log.error(`Redis error: ${err}`) })

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
})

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
    * Audit event object type
    * @type {string}
    * @readonly
    */
   static get TYPE() { return 'access_profiles' }

   /**
    * Read all access profiles from redis
    * @return {Promise<AccessProfileModel[]>} promise with array of model instances or error
    */
   static async readAll() {
     const profiles = await Util.listModels(db, 'access_profiles_all', `access_profile:`, AccessProfileModel, 'access_profile')
     const promises = profiles.map(profile => profile.readAccessPoints())
     await Promise.all(promises)
     return profiles
   }

   /**
    * Read access point with specified UUID
    * @param  {string} uuid
    * @return {Promise<AccessProfileModel|null>}      promise with access point model instance or null
    */
   static async findById(uuid) {
     const profile = await Util.readModel(db, `access_profile:${uuid}`, AccessProfileModel, 'access_profile')
     await profile.readAccessPoints()
     return profile
   }


   /**
    * Removes access point from all access profiles by appending remove
    * commands to specified multi request
    * @param  {string} uuid  access point UUID
    * @param  {object} multi redis db multi request to append remove commands to
    * @return {Promise<object>}       promise with @multi or error
    */
   static async onAccessPointDelete(uuid, multi) {
     const hashes = await new Promise((resolve, reject) => {
       let sets = []
       Util.scan(db, '0', `access_profile_points:*`, sets, (err, res) => {
         if (err) {
           reject(new Error(`Error scanning for access profile points: ${err}`))
         } else {
           resolve(res)
         }
       })
     })

     hashes.forEach(hash => {
       multi.hdel(hash, uuid, err => {
         if (err) {
           log.error(`Error removing access point ${uuid} from access profile points hash ${hash}: ${err}`)
         }
       })
     })

     return multi
   }

   /**
    * Creates new AccessProfileModel instance
    * @param {AccessProfileModel.AccessProfileParameters} data - parameters
    */
  constructor(data) {
    if (data) {
      this.data_ = data
      this.access_points_ = {}
      if (data.access_points) {
        data.access_points.forEach(access_point => {
          this.access_points_[`${access_point.uuid}`] = access_point.schedule_uuid
        })
        delete this.data_.access_points
      }
    } else {
      this.data_.uuid = uuid()
      this.data_.name = 'access profile'
      this.access_points_ = []
    }
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {string} */
  get name() { return this.data_.name }
  /** @type {object[]} */
  get access_points() { return this.access_points_ }

  /**
   * Create new access profile in data base. Returnes RequestError instance
   * if profile already exists
   * @return {Promise} empty promise or RequestError
   * @see RequestError
   */
  async create() {
    await new Promise((resolve, reject) => {
      db.exists(`access_profile:${this.uuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error checking access profile ${this.uuid} for existance ${err}`))
        } else {
          if (res === 0) {
            resolve()
          } else {
            reject(new RequestError(409, `Access profile ${this.uuid} already exists`))
          }
        }
      })
    })

    // Add to staff list
    const multi = db.multi()
    multi.rpush('access_profiles_all', this.uuid, err => {
      if (err) { log.error(`Error adding access_profile ${this.uuid} to list: ${err}`) }
    })
    return this.record(multi)
  }

  /**
   * Record access profile data to data base
   * @param {Obejct} [multi] - redis multi object
   * @return {Promise} empty promise or error
   */
  record(multi) {
    if (!multi) { multi = db.multi() }

    return new Promise((resolve, reject) => {
      multi.hmset(`access_profile:${this.uuid}`, this.data_, err => {
        if (err) { log.error(`Error recording access profile ${this.uuid}: ${err}`) }
      })
      multi.del(`access_profile_points:${this.uuid}`, err => {
        if (err) { log.error(`Error deleting profile ${this.uuid} access points: ${err}`) }
      })

      if (Object.keys(this.access_points_).length) {
        multi.hmset(`access_profile_points:${this.uuid}`, this.access_points_, err => {
          if (err) { log.error(`Error recording access profile ${this.uuid} access points (${JSON.stringify(this.access_points)}): ${err}`) }
        })
      }

      multi.exec((err, result) => {
        if (err) {
          reject(new Error(`Error recording access profile ${this.uuid} data: ${err}`))
        } else {
          for (let res of result) {
            if (res instanceof redis.RedisError) {
              reject(new Error(`Error recording access profile ${this.uuid} data: ${res}`))
              return
            }
            resolve()
          }
        }
      })

    })
  }

  /**
   * Update access profile
   * @param  {AccessProfileParameters} profile - update
   * @return {Promise}         empty promise or error
   */
  update(profile) {
    const update = new AccessProfileModel(profile)
    this.data_ = update.data_
    this.access_points_ = update.access_points
    return this.record()
  }

  /**
   * Remove access profile data from data base
   * @return {Promise} empty promise or error
   */
  delete() {
    return new Promise((resolve, reject) => {
      const multi = db.multi()
      multi.lrem('access_profiles_all', 1, this.uuid, err => {
        if (err) { log.error(`Error deleting access profile ${this.uuid} from list: ${err}`) }
      })
      multi.del(`access_profile:${this.uuid}`, err => {
        if (err) { log.error(`Error deleting access profile ${this.uuid} hash: ${err}`) }
      })
      multi.del(`access_profile_points:${this.uuid}`, err => {
        if (err) { log.error(`Error deleting access profile ${this.uuid} points (${JSON.stringify(this.access_points)}): ${err}`)}
      })
      multi.exec((err, result) => {
        if (err) {
          reject(new Error(`Error deleting access profile ${this.uuid}: ${err}`))
        } else {
          for (let res of result) {
            if (res instanceof redis.RedisError) {
              reject(new Error(`Error deleting access profile ${this.uuid}: ${res}`))
              return
            }
            resolve()
          }
        }
      })
    })
  }

  /**
   * Get JSON representation of AccessProfileModel instance
   * @return {AccessProfileModel.AccessProfileParameters} - JSON representation of model instance
   */
  json() {
    const ret = {}
    Object.keys(this.data_).forEach(key => {
      ret[key] = this.data_[key]
    })
    ret.access_points = []
    Object.keys(this.access_points).forEach(key => {
      ret.access_points.push({ uuid: key, schedule_uuid: this.access_points[key] })
    })
    return ret
  }

  /**
  * Read attached access points
  * @private
  */
  readAccessPoints() {
    return new Promise((resolve, reject) => {
      db.hgetall(`access_profile_points:${this.uuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error reading access profile ${this.uuid} attached access points`))
        } else {
          if (res) { this.access_points_ = res } else { this.access_points_ = {} }
          resolve()
        }
      })
    })
  }

}

module.exports = AccessProfileModel
