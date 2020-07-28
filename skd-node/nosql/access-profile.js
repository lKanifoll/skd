/**
 * Access profile model
 * @module nosql/access-profile
 * @see AccessProfileModel
 * @see module:nosql/access-profile
 * @see module:nosql/access-point
 * @see modlue:nosql/basic-model-impl
 */
const config = require('config')
const intel = require('intel')
const path = require('path')
const Util = require(path.join(__dirname, './util'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))
const BasicModelImpl = require(path.join(__dirname, './basic-model-impl'))

const log = intel.getLogger('REST.MODEL.ACCESS_PROFILE')
const db = dbManager.createConnection(config.redis_main, log)

/**
 * Class AccessProfileModel represents access profile redis model
 * @extends BasicModelImpl
 * @alias AccessProfileModel
 * @see BasicModelImpl
 */
class AccessProfileModel extends BasicModelImpl {
  /**
   * @typedef AccessProfileModel.AccessProfileParameters
   * @type {object}
   * @property {string} uuid
   * @property {string} name
   * @property {string[]} access_points - array of profile's access points
   */

  /**
   * Db connection
   * @type {object}
   * @readonly
   */
  static get DB() { return db }

  /**
   * Model type
   * @type {String}
   * @readonly
   */
 static get TYPE() { return 'access_profiles' }

 /**
  * Models list key in db
  * @type {string}
  * @readonly
  */
 static get LIST_KEY() { return 'access_profiles_all' }

 /**
 * Models keys namespace in db
 * @type {string}
 * @readonly
 */
 static get DB_NAMESPACE() { return 'access_profile:' }

 /**
 * Model description
 * @type {string}
 * @readonly
 */
 static get MODEL_DESCRIPTION() { return 'access profile' }

 /**
  * Model logger
  * @type {object}
  * @readonly
  */
 static get LOG() { return log }

 /**
  * Model creation redis script
  * @type {string}
  * @readonly
  */
 static get CREATE_SCRIPT() { return 'access-profile/create.lua' }

 /**
  * Model update redis script
  * @type {string}
  * @readonly
  */
 static get UPDATE_SCRIPT() { return 'access-profile/update.lua' }

 /**
  * Model deletion redis script
  * @type {string}
  * @readonly
  */
 static get DELETE_SCRIPT() { return 'access-profile/delete.lua' }

 /**
 * Model logger name
 * @type {string}
 * @readonly
 */
 static get LOGGER_NAME() { return 'ACCESS_PROFILE' }

 /**
 * Model name property
 * @type {string}
 * @readonly
 */
 static get AUDIT_NAME_PROP() { return 'audit_name' }

 /**
  * Get model properties that are number
  * @type {string[]}
  * @readonly
  */
 static get NUMBER_PROPS() { return [] }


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
    super(data)
    if (data) {
      this.access_points_ = {}
      if (data.access_points) {
        data.access_points.forEach(access_point => {
          this.access_points_[`${access_point.uuid}`] = access_point.schedule_uuid
        })
        delete this.data_.access_points
      }
    } else {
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
  /** @type {string} */
  get audit_name() { return 'Профиль доступа ' + (this.name || this.id) }

  onRead() {
    return this.readAccessPoints()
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
   * Get JSON representation of AccessProfileModel instance
   * @return {AccessProfileModel.AccessProfileParameters} - JSON representation of model instance
   */
  json() {
    const ret = { ...this.data_ }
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
