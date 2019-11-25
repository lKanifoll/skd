/**
 * Apb export config module
 * @module nosql/apb-export-config
 * @see ApbExportConfigModel
 */

const redis = require('redis')
const intel = require('intel')
const config = require('config')
const path = require('path')
const Util = require(path.join(__dirname, './util'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const RequestError = require(path.join(__dirname, '../util/request-error'))

const log = intel.getLogger('REST.MODEL.APB_EXPORT_CONFIG')
const db = redis.createClient(config.redis_config)
db.on('error', err => log.error(`Redis error: ${err.message}`))

/**
 * @class ApbExportConfigModel represents apb export configuration
 * @alias ApbExportConfigModel
 */
class ApbExportConfigModel {

  /**
   * @typedef ApbExportConfigModel.ExportParameters
   * @property {string} period            - export events in period
   * @property {string[]} outer_zones     - zones moving to which is interpreted as exit, from - entrance
   * @property {string[]} inner_zones     - zones moving to which is interpreted as entrance, from - exit
   * @property {string} delimeter         - CSV delimeter
   * @property {object[]} [staff_filter]  - staff filter
   */

  /**
   * Read all apb export configurations
   * @return {Promise<ApbExportConfigModel[]>} - promise with apb export configurations array
   */
  static readAll() {
    return Util.listModels(db, 'apb_export_configs_all', 'apb_export_config:', ApbExportConfigModel, 'apb export config')
  }

  /**
   * Get apb export configuration by id
   * @param  {string} uuid - config UUID
   * @return {Promise<ApbExportConfigModel|null>}      promise with configuration or null
   */
  static findById(uuid) {
    return Util.readModel(db, 'apb_export_config:' + uuid, ApbExportConfigModel, 'apb export config')
  }

  /**
   * Delete apb export configuration by id
   * @param  {string} uuid - config UUID
   * @return {Promise}      empty promise
   */
  static deleteById(uuid) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('apb_export/delete-config.lua')
      if (sha) {
        db.evalsha(sha, 1, uuid, (err, res) => {
          if (err) { reject(new Error(`Error deleting zone control export "${uuid}": ${err}`)); return }

          if (res === 'ok') {
            replicator.replicate('apb_export/delete-config.lua', [uuid], [])
              .catch(err => log.error(`Error replicating 'apb_export/delete-config.lua': ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(404, `Zone control export configuration "${uuid}" does not exists`))
          }
        })
      } else {
        reject(new Error(`'apb_export/delete-config.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Create new instance of ApbExportConfigModel
   * @param {ApbExportConfigModel.ExportParameters} data - export parameters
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

  /**
   * Create apb export configuration in db
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('apb_export/create-config.lua')
      if (sha) {
        db.evalsha(sha, 1, this.uuid, JSON.stringify(this.data_), (err, res) => {
          if (err) { reject(new Error(`Error creating apb export config ${this.uuid}: ${err}`)); return }
          if (res === 'ok') {
            replicator.replicate('apb_export/create-config.lua', [this.uuid], [JSON.stringify(this.data_)])
              .catch(err => log.error(`Data replication error: ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(409, `Config ${this.uuid} already exists`))
          }
        })
      } else {
        reject(new Error(`'apb_export/create-config.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Update export configuration
   * @param  {ApbExportConfigModel.ExportParameters} data - new parameters
   * @return {Promise}      empty promise
   */
  update(data) {
    const update = new ApbExportConfigModel(data)
    this.data_ = update.data_

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('apb_export/update-config.lua')
      if (sha) {
        db.evalsha(sha, 1, this.uuid, JSON.stringify(this.data_), err => {
          if (err) { reject(new Error(`Error recording card ${this.uuid}: ${err}`)); return }
          replicator.replicate('apb_export/update-config.lua', [this.uuid], [JSON.stringify(this.data_)])
            .catch(err => log.error(`Data replication error: ${err.message}`))
          resolve()
        })
      } else {
        reject(new Error(`'apb_export/update-config.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Get configuration as JSON object
   * @return {ApbExportConfigModel.ExportParameters} - configuration as JSON object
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

module.exports = ApbExportConfigModel
