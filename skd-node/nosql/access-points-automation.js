/**
 * Access points automation module
 * @module nosql/access-points-automation
 * @see module:nosql/access-points-automation
 * @see AccessPointsAutomationModel
 * @see AccessPointModel
 * @see DeviceModel
 */

const intel = require('intel')
const redis = require('redis')
const config = require('config')
const path = require('path')
const Util = require(path.join(__dirname, './util'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const replicator = require(path.join(__dirname, '../util/replicator'))

const log = intel.getLogger('REST.MODEL.ACCESS_POINTS_AUTOMATION')
const db = redis.createClient(config.redis_main)

db.on('error', err => log.critical(`Redis error: ${err}`))

process.on('SkdClose', () => {
  db.quit()
})

/**
 * @class AccessPointsAutomationModel implements access points automation
 * @alias AccessPointsAutomationModel
 */
class AccessPointsAutomationModel {

  /**
   * @typedef AccessPointsAutomationParameters
   * @type {object}
   * @property {string} uuid
   * @property {string} name
   * @property {string[]} access_points           - access points which state will be changed on triggering
   * @property {string} access_points_state       - state to set access points to on automation triggerred
   * @property {string} [sensor]                  - sensor to trigger automation in format: <device_UUID>:<subdevice_address>
   * @property {string} [code]                    - code to activate automation
   * @property {string} [sensor_type]             - sensort type: NC or NO (if not specified - assumed NC)
   * @property {string} [state_return_timout_sec] - timeout to return access points to initial state
   */

  /**
   * Access point automation object type
   * @type {string}
   * @readonly
   */
  static get TYPE() { return 'access_points_automations' }

  /**
   * Model list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'access_points_automations_all' }

  /**
   * Get all access points automations UUIDs
   * @return {Promise<string[]>} - access points UUIDs list
   */
  static async readAllIds() {
    return Util.readModelList(db, 'access_points_automations_all')
  }

  /**
   * Read all access points automations from database
   * @return {Promise<AccessPointsAutomationModel[]>} - promise with array of access points or error
   */
  static async readAll() {
    const models = await Util.listModels(db, AccessPointsAutomationModel.LIST_KEY, `access_points_automation:`, AccessPointsAutomationModel, 'access points automation')
    await Promise.all(models.map(model => model.readAccessPoints()))
    return models
  }

  /**
   * Read list of access points automations
   * @param  {string[]} automations - automatisation UUIDs list
   * @return {Promise<AccessPointsAutomationModel[]>}       promise with read models array
   */
  static async readList(autos) {
    const models = await Util.readModels(db, autos.map(uuid => `access_points_automation:${uuid}`), AccessPointsAutomationModel, 'access points automation')
    await Promise.all(models.map(model => model.readAccessPoints()))
    return models
  }

  /**
   * Delete access points automation UUIDS
   * @param  {string} uuid - UUID
   * @return {Promise}      empty promise
   */
  static deleteById(uuid) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('access-points-automation/delete.lua')
      if (!sha) { throw new Error(`'access-points-automation/delete.lua' sha was not found`) }

      db.evalsha(sha, 1, uuid, (err, res) => {
        if (err) { return reject(new Error(`Db error: ${err}`)) }
        if (!res) { return reject(new RequestError(404, `Access points automation ${uuid} does not exists`)) }
        replicator.replicate('access-points-automation/delete.lua', [this.uuid])
          .catch(err => log.error(`Error replicating "${this.uuid}" with 'access-points-automation/delete.lua': ${err.message}`))
        resolve()
      })
    })
  }

  /**
   * Find access point by UUID
   * @param  {string} uuid - UUID to search
   * @return {Promise<AccessPointsAutomationModel>}      promise with found access point or null or error
   */
  static async findById(uuid) {
    const model = await Util.readModel(db, `access_points_automation:${uuid}`, AccessPointsAutomationModel, 'access points automation')
    if (!model) { return null }
    await model.readAccessPoints()
    return model
  }

  /**
   * Create new instance of AccessPointsAutomationModel
   * @param {AccessPointsAutomationModel.AccessPointsAutomationParameters} data - raw data
   */
  constructor(data) {
    this.data_ = data

    this.data_.sensor_type = data.sensor_type || 'NC'
    if (typeof this.data_.return_to_initial_state === 'string') {
      this.data_.return_to_initial_state = this.data_.return_to_initial_state == '1'
    }

    if (this.data_.sensor_line_control !== undefined) {
      this.data_.sensor_line_control = !!this.data_.sensor_line_control
    }

    if (this.data_.state_return_timout_sec && typeof this.data_.state_return_timout_sec !== 'number') {
      this.data_.state_return_timout_sec = Number.parseInt(this.data_.state_return_timout_sec, 10)
      if (Number.isNaN(this.data_.state_return_timout_sec) || this.data_.state_return_timout_sec < 5) {
        delete this.data_.state_return_timout_sec
      }
    }

    if (this.data_.code) { this.data_.code = Number.parseInt(this.data_.code, 10) }
  }

  /** @type {string} **/
  get uuid() { return this.data_.uuid }
  /** @type {string} **/
  get name() { return this.data_.name || '' }

  /**
   * Create new access points automation in db
   * @return {Pomise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('access-points-automation/create.lua')
      if (!sha) { throw new Error(`'access-points-automation/create.lua' sha was not found`) }

      const dataStr = JSON.stringify(this.data_)
      db.evalsha(sha, 1, this.uuid, dataStr, (err, res) => {
        if (err) { return reject(new Error(`Db error: ${err}`)) }
        if (!res) { return reject(new RequestError(409, `Access points automation ${this.uuid} already exists`)) }
        if (res !== 'ok') { return reject(new RequestError(400, res[1])) }
        replicator.replicate('access-points-automation/create.lua', [this.uuid], [dataStr])
          .catch(err => log.error(`Error replicating "${this.uuid}" with 'access-points-automation/create.lua': ${err.message}`))
        resolve()
      })
    })
  }

  /**
   * Update access point automation data by UUID
   * @param  {AccessPointsAutomationModel.AccessPointsAutomationParameters} data - raw data
   * @return {Promise}      empty promise
   */
  update(data) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('access-points-automation/update.lua')
      if (!sha) { throw new Error(`'access-points-automation/update.lua' sha was not found`) }

      data.rev_id = Number.parseInt(this.data_.rev_id, 10) + 1
      const dataStr = JSON.stringify(data)
      db.evalsha(sha, 1, this.uuid, dataStr, (err, res) => {
        if (err) { return reject(new Error(`Db error: ${err}`)) }
        if (!res) { return reject(new RequestError(404, `Access points automation ${this.uuid} does not exists`)) }
        if (res !== 'ok') { return reject(new RequestError(400, res[1])) }
        replicator.replicate('access-points-automation/update.lua', [this.uuid], [dataStr])
          .catch(err => log.error(`Error replicating "${this.uuid}" with 'access-points-automation/update.lua': ${err.message}`))
        resolve()
      })
    })
  }

  /**
   * Read automation access points list
   * @return {Promise} empty promise
   */
  readAccessPoints() {
    return new Promise((resolve, reject) => {
      db.lrange('access_points_automation_points:' + this.uuid, 0, -1, (err, res) => {
        if (err) { return reject(new Error(`Error reading access points list from db: ${err}`)) }
        this.data_.access_points = res
        resolve()
      })
    })
  }

  /**
   * Set data replication revision
   * @param {number|string} revision - access profile revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset('access_points_automation:' + this.uuid, 'rev_id', revision, err => {
        if (err) { return reject(new Error(`Error setting revision to access points automation ${this.uuid}: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Get AccessPointsAutomationModel as JSON object
   * @return {object} AccessPointsAutomationModel as JSON object
   */
  json() {
    const ret = { ...this.data_ }
    delete ret.rev_id
    return ret
  }
}

module.exports = AccessPointsAutomationModel
