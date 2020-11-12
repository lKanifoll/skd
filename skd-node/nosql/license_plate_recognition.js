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

  /**
   * Read all LPRs
   * @return {Promise<LicensePlateRecognitionModel[]>} - models instances
   */
  static async readAll() {
    const multi = db.multi()
    const list = this.LIST_KEY
    const namespace = this.DB_NAMESPACE
    const Model = this
    const name = this.MODEL_DESCRIPTION

    const keys = await new Promise((resolve, reject) => {
      db.lrange(list, 0, -1, (err, results) => {
        if (err) { return reject(new Error(`Error getting ${name} list: ${err}`)) }
        resolve(results)
      })
    })

    const promises = keys.map(key => {
      return new Promise((resolve, reject) => {
        multi.hgetall(`${namespace}${key}`, err => {
          if (err) {
            reject(new Error(`Error getting ${name} ${key} from db: ${err}`))
          }
        })

        multi.lrange(`access_point_by_lpr:${key}`, 0, -1, err => {
          if (err) { return reject(new Error(`Error reading access point by LPR from db: ${err}`)) }
        })

        multi.exec((err, results) => {
          if (err) { return reject(new Error(`Error getting automations access points list from db: ${err}`)) }
          resolve(results)
        })
      })
    })
    const instances = (await Promise.all(promises)).filter(instance => instance !== null)

    const modelData = 0
    const link_to_access_point_uuid = 1

    return instances.map(object => {
      if (object[link_to_access_point_uuid] && object[link_to_access_point_uuid].length) {
        object[modelData].link_to_access_point_uuid = object[link_to_access_point_uuid][0]
      }

      return new Model(object[modelData])
    })
  }

  /**
   * Find model by id
   * @param  {string} key - LPR uuid
   * @return {Promise<BasicModelImpl|null>}       promise with found model instance or null
   */
  static async findById(key) {
    const multi = db.multi()
    const namespace = this.DB_NAMESPACE
    const name = this.MODEL_DESCRIPTION
    const Model = this

    const object = await new Promise((resolve, reject) => {
      multi.hgetall(`${namespace}${key}`, err => {
        if (err) {
          reject(new Error(`Error getting ${name} ${key} from db: ${err}`))
        }
      })

      multi.lrange(`access_point_by_lpr:${key}`, 0, -1, err => {
        if (err) { return reject(new Error(`Error reading access point by LPR from db: ${err}`)) }
      })

      multi.exec((err, results) => {
        if (err) { return reject(new Error(`Error getting automations access points list from db: ${err}`)) }
        resolve(results)
      })
    })

    const modelData = 0
    const link_to_access_point_uuid = 1

    if (object[link_to_access_point_uuid] && object[link_to_access_point_uuid].length) {
      object[modelData].link_to_access_point_uuid = object[link_to_access_point_uuid][0]
    }

    return new Model(object[modelData])
  }

  /** @type {String} */
  get audit_name() {
    return `Устройство распознавания номеров ${super.uuid}`;
  }
}

module.exports = LicensePlateRecognitionModel
