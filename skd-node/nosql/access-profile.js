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
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))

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
    * Model list key in db
    * @type {string}
    */
   static get LIST_KEY() { return 'access_profiles_all' }

   /**
    * Get all access profiles UUIDs
    * @return {Promise<string[]>} - access profiles UUIDs list
    */
   static readAllIds() {
     return Util.readModelList(db, 'access_profiles_all')
   }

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
    * Read list of access profiles
    * @param  {string[]} profiles - access profiles UUIDs list
    * @return {Promise<AccessProfileModel[]>}       promise with read models array
    */
   static async readList(profiles) {
     const models = await Util.readModels(db, profiles.map(uuid => `access_profile:${uuid}`), AccessProfileModel, 'access profile')
     await Promise.all(models.map(profile => profile.readAccessPoints()))
     return models
   }

   /**
    * Read access point with specified UUID
    * @param  {string} uuid
    * @return {Promise<AccessProfileModel|null>}      promise with access point model instance or null
    */
   static async findById(uuid) {
     const profile = await Util.readModel(db, `access_profile:${uuid}`, AccessProfileModel, 'access_profile')
     if (!profile) { return null }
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
  /** @type {number|string|undefined} */
  get rev_id() { return this.data_.rev_id }

  /**
   * Set data replication revision
   * @param {number|string} revision - access profile revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset('access_profile:' + this.uuid, 'rev_id', revision, err => {
        if (err) { return reject(new Error(`Error setting revision to access profile ${this.uuid}: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Create new access profile in data base. Returnes RequestError instance
   * if profile already exists
   * @return {Promise} empty promise or RequestError
   * @see RequestError
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('access-profile/create.lua')
      if (sha) {
        const dataStr = JSON.stringify(this.data_), pointsStr = JSON.stringify(this.access_points_)
        db.evalsha(sha, 1, this.uuid, dataStr, pointsStr, (err, res) => {
          if (err) { reject(new Error(`Error creating access profile ${this.uuid}: ${err}`)); return }
          if (!res) { reject(new RequestError(409, `Access profile ${this.uuid} already exists`)); return }

          if (res === 'ok') {
            replicator.replicate('access-profile/create.lua', [this.uuid], [dataStr, pointsStr])
              .catch(err => log.error(`Error replicating ${this.uuid} with 'access-profile/create.lua': ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(400, res[1]))
          }
        })
      } else {
        reject(new Error(`'access-profile/create.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Update access profile
   * @param  {AccessProfileParameters} profile - update
   * @return {Promise}         empty promise or error
   */
  update(profile) {
    profile.rev_id = parseInt(this.data_.rev_id, 10) + 1
    const update = new AccessProfileModel(profile)
    this.data_ = update.data_
    this.access_points_ = update.access_points

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('access-profile/update.lua')
      if (sha) {
        const dataStr = JSON.stringify(this.data_), pointsStr = JSON.stringify(this.access_points_)
        db.evalsha(sha, 1, this.uuid, dataStr, pointsStr, (err, res) => {
          if (err) { reject(new Error(`Error updating access profile ${this.uuid}: ${err}`)); return }
          if (!res) { reject(new RequestError(404, `Access profile ${this.uuid} does not exist`)); return }

          if (res === 'ok') {
            replicator.replicate('access-profile/update.lua', [this.uuid], [dataStr, pointsStr])
              .catch(err => log.error(`Error replicating ${this.uuid} with 'access-profile/update.lua': ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(400, res[1]))
          }
        })
      } else {
        reject(new Error(`'access-profile/update.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Remove access profile data from data base
   * @return {Promise} empty promise or error
   */
  delete() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('access-profile/delete.lua')
      if (sha) {
        db.evalsha(sha, 1, this.uuid, (err, res) => {
          if (err) { reject(new Error(`Error deleting access profile ${this.uuid}: ${err}`)); return }
          if (res) {
            replicator.replicate('access-profile/delete.lua', [this.uuid], [])
              .catch(err => log.error(`Error replicating ${this.uuid} with 'access-profile/delete.lua': ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(404, `Access profile ${this.uuid} does not exist exists`))
          }
        })
      } else {
        reject(new Error(`'access-profile/delete.lua' sha1 was not found`))
      }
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

    delete ret.rev_id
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
