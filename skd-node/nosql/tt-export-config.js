/**
 * Apb export config module
 * @module nosql/tt-export-config
 * @see TtExportConfigModel
 */

const intel = require('intel')
const config = require('config')
const path = require('path')
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const BasicModelImpl = require(path.join(__dirname, './basic-model-impl'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))

const log = intel.getLogger('REST.MODEL.TT_EXPORT_CONFIG')
const db = dbManager.createConnection(config.redis_config, log)

/**
 * @class TtExportConfigModel represents time tracking export configuration
 * @extends BasicModelImpl
 * @alias TtExportConfigModel
 */
class TtExportConfigModel extends BasicModelImpl {

  /**
   * @typedef TtExportConfigModel.ExportParameters
   * @property {string} period            - export events in period
   * @property {string} name              - user defined name
   * @property {string[]} outer_zones     - zones moving to which is interpreted as exit, from - entrance
   * @property {string[]} inner_zones     - zones moving to which is interpreted as entrance, from - exit
   * @property {string} delimeter         - CSV delimeter
   * @property {object[]} [staff_filter]  - staff filter
   */

  /** @type {string} */
  static get CONFIG_TYPE() { return 'export' }
  /** @type {string} */
  static get DEFAULT_FORMAT() { return 'CSV' }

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
 static get TYPE() { return `tt_${this.CONFIG_TYPE}/configs` }

 /**
  * Models list key in db
  * @type {string}
  * @readonly
  */
 static get LIST_KEY() { return `apb_${this.CONFIG_TYPE}_configs_all` }

 /**
 * Models keys namespace in db
 * @type {string}
 * @readonly
 */
 static get DB_NAMESPACE() { return `apb_${this.CONFIG_TYPE}_config:` }

 /**
 * Model description
 * @type {string}
 * @readonly
 */
 static get MODEL_DESCRIPTION() { return `tt ${this.CONFIG_TYPE} config` }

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
 static get CREATE_SCRIPT() { return 'tt_export/create-config.lua' }

 /**
  * Model update redis script
  * @type {string}
  * @readonly
  */
 static get UPDATE_SCRIPT() { return 'tt_export/update-config.lua' }

 /**
  * Model deletion redis script
  * @type {string}
  * @readonly
  */
 static get DELETE_SCRIPT() { return 'tt_export/delete-config.lua' }

 /**
 * Model logger name
 * @type {string}
 * @readonly
 */
 static get LOGGER_NAME() { return 'TT_CONFIG' }

 /**
 * Model audit name name property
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
   * Delete tt export configuration by id
   * @param  {string} uuid - config UUID
   * @return {Promise}      empty promise
   */
  static deleteById(uuid) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(this.DELETE_SCRIPT)
      if (sha) {
        db.evalsha(sha, 2, uuid, this.CONFIG_TYPE, (err, res) => {
          if (err) { reject(new Error(`Error deleting zone control export "${uuid}": ${err}`)); return }

          if (res === 'ok') {
            replicator.replicate(this.DELETE_SCRIPT, [uuid, this.CONFIG_TYPE], [])
              .catch(err => log.error(`Error replicating '${this.DELETE_SCRIPT}': ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(404, `Time tracking ${this.CONFIG_TYPE} configuration "${uuid}" does not exists`))
          }
        })
      } else {
        reject(new Error(`'${this.DELETE_SCRIPT}' sha1 was not found`))
      }
    })
  }

  /**
   * Create new instance of TtExportConfigModel
   * @param {TtExportConfigModel.ExportParameters} data - export parameters
   */
  constructor(data) {
    super(data)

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

    if (data.lunch_break_mode !== undefined) {
      this.data_.lunch_break_mode = String(data.lunch_break_mode)
    }
    if (data.count_time_mode !== undefined) {
      this.data_.count_time_mode = String(data.count_time_mode)
    }
    if (data.use_zones !== undefined) {
      this.data_.use_zones = String(data.use_zones)
    }
    if (data.lunch_calc_day_end !== undefined) {
      this.data_.lunch_calc_day_end = String(data.lunch_calc_day_end)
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
  /** @type {string} */
  get audit_name() { return 'Конфигурация экспорта УРВ ' + this.data_.name }
   /** @type {string} */
  get additional_field() { return this.data_.additional_field }

  /**
   * Create tt export configuration in db
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(this.constructor.CREATE_SCRIPT)
      if (sha) {
        db.evalsha(sha, 2, this.uuid, this.constructor.CONFIG_TYPE, JSON.stringify(this.data_), (err, res) => {
          if (err) { reject(new Error(`Error creating tt config ${this.uuid}: ${err}`)); return }
          if (res === 'ok') {
            replicator.replicate(this.constructor.CREATE_SCRIPT, [this.uuid, this.constructor.CONFIG_TYPE], [JSON.stringify(this.data_)])
              .catch(err => log.error(`Data replication error: ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(409, `Config ${this.uuid} already exists`))
          }
        })
      } else {
        reject(new Error(`'${this.constructor.CREATE_SCRIPT}' sha1 was not found`))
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
    update.data_.rev_id = Number.parseInt(this.data_.rev_id, 10) + 1
    this.data_ = update.data_

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(this.constructor.UPDATE_SCRIPT)
      if (sha) {
        db.evalsha(sha, 2, this.uuid, this.constructor.CONFIG_TYPE, JSON.stringify(this.data_), err => {
          if (err) { reject(new Error(`Error recording card ${this.uuid}: ${err}`)); return }
          replicator.replicate(this.constructor.UPDATE_SCRIPT, [this.uuid, this.constructor.CONFIG_TYPE], [JSON.stringify(this.data_)])
            .catch(err => log.error(`Data replication error: ${err.message}`))
          resolve()
        })
      } else {
        reject(new Error(`'${this.constructor.UPDATE_SCRIPT}' sha1 was not found`))
      }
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
