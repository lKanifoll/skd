/**
 * StaffBio model module
 * @module nosql/staff-bio
 * @see StaffBioModel
 */

const { redis_main } = require('config')
const intel = require('intel')
const path = require('path')
const BasicModelImpl = require(path.join(__dirname, './basic-model-impl'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const replicator = require(path.join(__dirname, '../util/replicator'))

const log = intel.getLogger('REST.MODEL.STAFF_BIO')
const db = dbManager.createConnection(redis_main, log)

/**
 * @class StaffBioModel represents directory in database
 * @alias StaffBioModel
 */
class StaffBioModel extends BasicModelImpl {

  /**
   * @typedef StaffBioModel.Params
   * @type {Object}
   * @property {String} uuid - link to user uuid
   * @property {String} model - bio-model
   * @property {String} data - JSON string data
   */

  /**
   * Db connection
   * @type {object}
   * @readonly
   */
  static get DB() { return db }

  /**
   * Audit events object type
   * @type {string}
   * @readonly
   */
  static get TYPE() { return 'staff_bio' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'staff_all' }

  /**
   * Models keys namespace in db
   * @type {string}
   * @readonly
   */
  static get DB_NAMESPACE() { return 'token:bio:' }

  /**
   * Model description
   * @type {string}
   * @readonly
   */
  static get MODEL_DESCRIPTION() { return 'staff_bio' }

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
  static get CREATE_SCRIPT() { return 'staff-bio/create.lua' }

  /**
   * Model update redis script
   * @type {string}
   * @readonly
   */
  static get UPDATE_SCRIPT() { return 'staff-bio/update.lua' }

  /**
   * Model deletion redis script
   * @type {string}
   * @readonly
   */
  static get DELETE_SCRIPT() { return 'staff-bio/delete.lua' }

  /**
   * Model logger name
   * @type {string}
   * @readonly
   */
  static get LOGGER_NAME() { return 'STAFF_BIO' }

  /**
   * Model audit name name property
   * @type {string}
   * @readonly
   */
  static get AUDIT_NAME_PROP() { return 'audit_name' }

  /** @type {String} */
  get audit_name() {
    return `Биометрия персонала ${super.uuid}`;
  }

  /**
   * Create new model record in db.
   * Rejects if model with same id already exists
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(this.constructor.CREATE_SCRIPT)
      if (sha) {
        this.constructor.DB.evalsha(sha, 2, this.data_.uuid, this.data_.model, this.data_.data, (err, res) => {
          if (err) { reject(new Error(`Error creating ${this.constructor.MODEL_DESCRIPTION} ${this.data_.uuid}: ${err}`)); return }
          if (!res) { reject(new RequestError(409, `${this.constructor.MODEL_DESCRIPTION} ${this.data_.uuid} already exists`)) }

          if (res !== 'ok') {
            return reject(new RequestError(400, res))
          }

          replicator.replicate(this.constructor.CREATE_SCRIPT, [this.data_.uuid, this.data_.model], [this.data_.data])
            .catch(err => this.constructor.log.error(`Error replicating ${this.data_.uuid} with '${this.constructor.CREATE_SCRIPT}': ${err.message}`))

          resolve()
        })
      } else {
        reject(new Error(`'${this.constructor.CREATE_SCRIPT}' sha1 was not found`))
      }
    })
  }

  /**
   * Update model parameters
   * @param {object} data - raw model parameters
   * @returns {Promise} empty promise or error
   */
  update(data) {
    data.rev_id = Number.parseInt(this.data_.rev_id, 10) + 1
    this.data_ = data

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(this.constructor.UPDATE_SCRIPT)
      if (sha) {
        this.constructor.DB.evalsha(sha, 1, this.data_.uuid, this.data_.model, this.data_.data, err => {
          if (err) { reject(new Error(`Error recording ${this.constructor.MODEL_DESCRIPTION} ${this.data_.uuid}: ${err}`)); return }
          replicator.replicate(this.constructor.UPDATE_SCRIPT, [this.data_.uuid, this.data_.model], [this.data_.data])
            .catch(err => this.constructor.LOG.error(`Data replication error: ${err.message}`))
          resolve()
        })
      } else {
        reject(new Error(`'${this.constructor.UPDATE_SCRIPT}' sha1 was not found`))
      }
    })
  }
}

module.exports = StaffBioModel
