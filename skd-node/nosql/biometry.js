/**
 * Biometry model module
 * @module nosql/biometry
 * @see BiometryModel
 */

const { redis_main } = require('config')
const intel = require('intel')
const path = require('path')
const BasicModelImpl = require(path.join(__dirname, './basic-model-impl'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))

const log = intel.getLogger('REST.MODEL.BIOMETRY')
const db = dbManager.createConnection(redis_main, log)

/**
 * @class BiometryModel represents directory in database
 * @alias BiometryModel
 */
class BiometryModel extends BasicModelImpl {

  /**
   * @typedef BiometryModel.Params
   * @type {Object}
   * @property {String} uuid
   * @property {String} name
   * @property {String} controller
   * @property {String} ip
   * @property {String} type
   * @property {String} identification_method
   * @property {String} link_to_access_point_uuid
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
  static get TYPE() { return 'biometry' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'biometry_all' }

  /**
   * Models keys namespace in db
   * @type {string}
   * @readonly
   */
  static get DB_NAMESPACE() { return 'biometry:' }

  /**
   * Model description
   * @type {string}
   * @readonly
   */
  static get MODEL_DESCRIPTION() { return 'biometry' }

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
  static get CREATE_SCRIPT() { return 'biometry/create.lua' }

  /**
   * Model update redis script
   * @type {string}
   * @readonly
   */
  static get UPDATE_SCRIPT() { return 'biometry/update.lua' }

  /**
   * Model deletion redis script
   * @type {string}
   * @readonly
   */
  static get DELETE_SCRIPT() { return 'biometry/delete.lua' }

  /**
   * Model logger name
   * @type {string}
   * @readonly
   */
  static get LOGGER_NAME() { return 'BIOMETRY' }

  /**
   * Model audit name name property
   * @type {string}
   * @readonly
   */
  static get AUDIT_NAME_PROP() { return 'audit_name' }

  onRead() {
    return new Promise((resolve, reject) => {
      db.lrange(`access_point_by_biometry:${this.uuid}`, 0, -1, (err, res) => {
        if (err) { return reject(new Error(`Error reading access point by biometry from db: ${err}`)) }
        else { this.data_.link_to_access_point_uuid = res && res.length ? res[0] : undefined; resolve() }
      })
    })
  }

  /** @type {String} */
  get audit_name() {
    return `Биометрия ${super.uuid}`;
  }
}

module.exports = BiometryModel
