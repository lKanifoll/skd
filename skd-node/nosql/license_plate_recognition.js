/**
 * Licence plate recognition model module
 * @module nosql/license_plate_recognition
 * @see LicensePlateRecognitionModel
 */

const { redis_main } = require('config')
const intel = require('intel')
const path = require('path')
const BasicModelImpl = require(path.join(__dirname, './basic-model-impl'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))

const log = intel.getLogger('REST.MODEL.LPR')
const db = dbManager.createConnection(redis_main, log)

/**
 * @class LicensePlateRecognitionModel represents directory in database
 * @alias LicensePlateRecognitionModel
 */
class LicensePlateRecognitionModel extends BasicModelImpl {

  /**
   * @typedef LicensePlateRecognitionModel.Params
   * @type {Object}
   * @property {String} uuid
   * @property {String} controller
   * @property {String} onvif_url
   * @property {String} type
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
  static get TYPE() { return 'lpr' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'lpr_all' }

  /**
   * Models keys namespace in db
   * @type {string}
   * @readonly
   */
  static get DB_NAMESPACE() { return 'lpr:' }

  /**
   * Model description
   * @type {string}
   * @readonly
   */
  static get MODEL_DESCRIPTION() { return 'licence plate recognition' }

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
  static get CREATE_SCRIPT() { return 'license_plate_recognition/create.lua' }

  /**
   * Model update redis script
   * @type {string}
   * @readonly
   */
  static get UPDATE_SCRIPT() { return 'license_plate_recognition/update.lua' }

  /**
   * Model deletion redis script
   * @type {string}
   * @readonly
   */
  static get DELETE_SCRIPT() { return 'license_plate_recognition/delete.lua' }

  /**
   * Model logger name
   * @type {string}
   * @readonly
   */
  static get LOGGER_NAME() { return 'LPR' }

  /**
   * Model audit name name property
   * @type {string}
   * @readonly
   */
  static get AUDIT_NAME_PROP() { return 'audit_name' }

  /** @type {String} */
  get audit_name() {
    return `Устройство распознавания номеров ${super.uuid}`;
  }
}

module.exports = LicensePlateRecognitionModel
