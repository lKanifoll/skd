/**
 * Access profile model
 * @module nosql/access-profile
 * @see AccessProfileModel
 * @see module:nosql/access-profile
 * @see module:nosql/access-point
 * @see module:nosql/basic-model-impl
 */
const { redis_main } = require('config')
const intel = require('intel')
const path = require('path')
const RequestError = require(path.join(__dirname, '../util/request-error'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))
const BasicModelImpl = require(path.join(__dirname, './basic-model-impl'))

const log = intel.getLogger('REST.MODEL.ACCESS_PROFILE')
const db = dbManager.createConnection(redis_main, log)

/**
 * Class AccessProfileModel represents access profile redis model
 * @extends BasicModelImpl
 * @alias AccessProfileModel
 * @see BasicModelImpl
 */
class AccessProfileModel extends BasicModelImpl {
  /** @typedef AccessProfileModel.AccessPoint
   * @type {object}
   * @property uuid
   * @property schedule_uuid
  */

  /**
   * @typedef AccessProfileModel.AccessProfileParameters
   * @type {object}
   * @property {string} uuid
   * @property {string} name
   * @property {string} rev_id
   * @property {AccessProfileModel.AccessPoint[]} access_points - array of profile's access points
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
    * Creates new AccessProfileModel instance
    * @param {AccessProfileModel.AccessProfileParameters} data - parameters
    */
  constructor(data) {
    super(data)
    if (data) {
      this.access_points_ = {}
      this.floors_ = {}
      if (data.access_points) {
        data.access_points.forEach(access_point => {
          this.access_points_[`${access_point.uuid}`] = access_point.schedule_uuid
          this.floors_[access_point.uuid] = access_point.floors
        })
        delete this.data_.access_points
      }
    } else {
      this.data_.name = 'access profile'
      this.access_points_ = []
    }
  }

  /** @type {string} */
  get name() { return this.data_.name }
  /** @type {AccessProfileModel.AccessPoint[]} */
  get access_points() { return this.access_points_ }
    /** @type {AccessProfileModel.AccessPoint[]} */
  get floors() { return this.floors_ }
  /** @type {string} */
  get audit_name() { return 'Профиль доступа ' + (this.name || this.id) }

  async onRead() {
    await this.readAccessPoints()
    await this.readFloors()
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
        const floorsStr = JSON.stringify(this.floors_)
        db.evalsha(sha, 1, this.uuid, dataStr, pointsStr, floorsStr, (err, res) => {
          if (err) { reject(new Error(`Error creating access profile ${this.uuid}: ${err}`)); return }
          if (!res) { reject(new RequestError(409, `Access profile ${this.uuid} already exists`)); return }

          if (res === 'ok') {
            replicator.replicate('access-profile/create.lua', [this.uuid], [dataStr, pointsStr, floorsStr])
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
   * @param  {AccessProfileModel.AccessProfileParameters} profile - update
   * @return {Promise}         empty promise or error
   */
  update(profile) {
    profile.rev_id = Number.parseInt(this.data_.rev_id, 10) + 1
    const update = new AccessProfileModel(profile)
    this.data_ = update.data_
    this.access_points_ = update.access_points
    this.floors_ = update.floors

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('access-profile/update.lua')
      if (sha) {
        const dataStr = JSON.stringify(this.data_), pointsStr = JSON.stringify(this.access_points_)
        const floorsStr = JSON.stringify(this.floors_)
        db.evalsha(sha, 1, this.uuid, dataStr, pointsStr, floorsStr, (err, res) => {
          if (err) { reject(new Error(`Error updating access profile ${this.uuid}: ${err}`)); return }
          if (!res) { reject(new RequestError(404, `Access profile ${this.uuid} does not exist`)); return }

          if (res === 'ok') {
            replicator.replicate('access-profile/update.lua', [this.uuid], [dataStr, pointsStr, floorsStr])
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
      ret.access_points.push({ uuid: key, schedule_uuid: this.access_points[key], floors: this.floors[key] })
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

  static readUserAccessProfile(uuid, userUuid){
    return new Promise((resolve, reject) => {
      db.hgetall(`access_profile:${uuid}:user:${userUuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error reading access profile ${uuid} attached access points`))
        } else {
          resolve(res)
        }
      })
    })
  }

  /*
  * Get user profiles
   * @return {string[]} - access profiles uuids
   */
  static getUserProfiles(userUuid){
    return new Promise((resolve, reject) => {
      db.hgetall(`token:${userUuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error getting user ${userUuid} profiles: ${err}`))
        }
        const result = []
        for (const key in res){
          if(key.includes('access_profile')){
            result.push(res[key])
          }
        }

        resolve(result)
      })
    })
  }

  /**
  * Read attached floors
  * @private
  */
  readFloors() {
    const promises = []
    Object.keys(this.access_points).forEach((pointUuid) => {
      const p = new Promise((resolve, reject) => {
        db.hgetall(`access_profile_points:${this.uuid}:floors:${pointUuid}`, (err, res) => {
          if (err) {
            reject(new Error(`Error reading access profile ${this.uuid} attached floors`))
          } else {
            if (res) { this.floors_[pointUuid] = res } else { this.floors_[pointUuid] = {} }
            resolve()
          }
        })
      })

      promises.push(p)
    })

    return Promise.all(promises)
  }
}

module.exports = AccessProfileModel
