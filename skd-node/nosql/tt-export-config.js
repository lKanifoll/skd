/**
 * Apb export config module
 * @module nosql/tt-export-config
 * @see TtExportConfigModel
 */

const redis = require('redis')
const intel = require('intel')
const config = require('config')
const path = require('path')
const Util = require(path.join(__dirname, './util'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const RequestError = require(path.join(__dirname, '../util/request-error'))

const log = intel.getLogger('REST.MODEL.TT_EXPORT_CONFIG')
const db = redis.createClient(config.redis_config)
db.on('error', err => log.critical(`Redis error: ${err.message}`))

/**
 * @class TtExportConfigModel represents time tracking export configuration
 * @alias TtExportConfigModel
 */
class TtExportConfigModel {

  /**
   * @typedef TtExportConfigModel.ExportParameters
   * @property {string} period            - export events in period
   * @property {string[]} outer_zones     - zones moving to which is interpreted as exit, from - entrance
   * @property {string[]} inner_zones     - zones moving to which is interpreted as entrance, from - exit
   * @property {string} delimeter         - CSV delimeter
   * @property {object[]} [staff_filter]  - staff filter
   */

  /** @type {string} */
  static get CONFIG_TYPE() { return 'export' }
  /** @type {string} */
  static get DEFAULT_FORMAT() { return 'CSV' }
  /** @type {string} */
  static get LIST_KEY() { return `apb_${this.CONFIG_TYPE}_configs_all` }

  /**
   * Access point automation object type
   * @type {string}
   * @readonly
   */
  static get TYPE() { return `apb_${this.CONFIG_TYPE}_configs` }

  /**
   * Get all access points UUIDs
   * @return {Promise<string[]>} - access points UUIDs list
   */
  static readAllIds() {
    return Util.readModelList(db, `apb_${this.CONFIG_TYPE}_configs_all`)
  }

  /**
   * Read all tt export configurations
   * @return {Promise<TtExportConfigModel[]>} - promise with tt export configurations array
   */
  static readAll() {
    return Util.listModels(db, `apb_${this.CONFIG_TYPE}_configs_all`, `apb_${this.CONFIG_TYPE}_config:`, this, `tt ${this.CONFIG_TYPE} config`)
  }

  /**
   * Read list of access points automations
   * @param  {string[]} automations - automatisation UUIDs list
   * @return {Promise<AccessPointsAutomationModel[]>}       promise with read models array
   */
  static async readList(configs) {
    return Util.readModels(db, configs.map(uuid => `apb_${this.CONFIG_TYPE}_config:${uuid}`), this, `tt ${this.CONFIG_TYPE} config`)
  }

  /**
   * Get tt export configuration by id
   * @param  {string} uuid - config UUID
   * @return {Promise<TtExportConfigModel|null>}      promise with configuration or null
   */
  static findById(uuid) {
    return Util.readModel(db, `apb_${this.CONFIG_TYPE}_config:` + uuid, this, `tt ${this.CONFIG_TYPE} config`)
  }

  /**
   * Delete tt export configuration by id
   * @param  {string} uuid - config UUID
   * @return {Promise}      empty promise
   */
  static deleteById(uuid) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('tt_export/delete-config.lua')
      if (sha) {
        db.evalsha(sha, 2, uuid, this.CONFIG_TYPE, (err, res) => {
          if (err) { reject(new Error(`Error deleting zone control export "${uuid}": ${err}`)); return }

          if (res === 'ok') {
            replicator.replicate('tt_export/delete-config.lua', [uuid, this.CONFIG_TYPE], [])
              .catch(err => log.error(`Error replicating 'tt_export/delete-config.lua': ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(404, `Zone control export configuration "${uuid}" does not exists`))
          }
        })
      } else {
        reject(new Error(`'tt_export/delete-config.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Create new instance of TtExportConfigModel
   * @param {TtExportConfigModel.ExportParameters} data - export parameters
   */
  constructor(data) {
    this.data_ = data

    if (Array.isArray(data.outer_zones)) {
      this.data_.outer_zones = data.outer_zones.join(',')
    }
    if (Array.isArray(data.inner_zones)) {
      this.data_.inner_zones = data.inner_zones.join(',')
    }

    this.data_.staff_filter = this.data_.staff_filter || []
    if (Array.isArray(data.staff_filter)) {
      this.data_.staff_filter = JSON.stringify(data.staff_filter)
    }
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {string} */
  get period() { return this.data_.period }
  /** @type {string} */
  get delimeter() { return this.data_.delimeter }
  /** @type {string} */
  get staff_filter() { return JSON.parse(this.data_.staff_filter ? this.data_.staff_filter : "[]") }
  /** @type {string[]} */
  get inner_zones() { return this.data_.inner_zones.length ? this.data_.inner_zones.split(',') : [] }
  /** @type {string[]} */
  get outer_zones() { return this.data_.outer_zones.length ? this.data_.outer_zones.split(',') : [] }
  /** @type {string} */
  get format() { return this.data_.format }

  /**
   * Create tt export configuration in db
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('tt_export/create-config.lua')
      if (sha) {
        db.evalsha(sha, 2, this.uuid, this.constructor.CONFIG_TYPE, JSON.stringify(this.data_), (err, res) => {
          if (err) { reject(new Error(`Error creating tt config ${this.uuid}: ${err}`)); return }
          if (res === 'ok') {
            replicator.replicate('tt_export/create-config.lua', [this.uuid, this.constructor.CONFIG_TYPE], [JSON.stringify(this.data_)])
              .catch(err => log.error(`Data replication error: ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(409, `Config ${this.uuid} already exists`))
          }
        })
      } else {
        reject(new Error(`'tt_export/create-config.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Update export configuration
   * @param  {TtExportConfigModel.ExportParameters} data - new parameters
   * @return {Promise}      empty promise
   */
  update(data) {
    const update = new this.constructor(data)
    update.data_.rev_id = parseInt(this.data_.rev_id, 10) + 1
    this.data_ = update.data_

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('tt_export/update-config.lua')
      if (sha) {
        db.evalsha(sha, 2, this.uuid, this.constructor.CONFIG_TYPE, JSON.stringify(this.data_), err => {
          if (err) { reject(new Error(`Error recording card ${this.uuid}: ${err}`)); return }
          replicator.replicate('tt_export/update-config.lua', [this.uuid, this.constructor.CONFIG_TYPE], [JSON.stringify(this.data_)])
            .catch(err => log.error(`Data replication error: ${err.message}`))
          resolve()
        })
      } else {
        reject(new Error(`'tt_export/update-config.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Set data replication revision
   * @param {number|string} revision - access profile revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset(`apb_${this.constructor.CONFIG_TYPE}_config:` + this.uuid, 'rev_id', revision, err => {
        if (err) { return reject(new Error(`Error setting revision to access points automation ${this.uuid}: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Get configuration as JSON object
   * @return {TtExportConfigModel.ExportParameters} - configuration as JSON object
   */
  json() {
    const ret = { ...this.data_ }

    ret.inner_zones = ret.inner_zones.length ? this.data_.inner_zones.split(',') : []
    ret.outer_zones = ret.outer_zones.length ? this.data_.outer_zones.split(',') : []

    const filter = JSON.parse(ret.staff_filter)
    if (!filter.length) { delete ret.staff_filter }
    else { ret.staff_filter = filter }

    delete ret.rev_id

    return ret
  }
}

module.exports = TtExportConfigModel
