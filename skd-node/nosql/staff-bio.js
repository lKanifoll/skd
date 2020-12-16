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
const replicator = require(path.join(__dirname, '../util/replicator'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const RequestError = require(path.join(__dirname, '../util/request-error'))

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
   * @property {String} uuid
   * @property {String} serial
   * @property {String} name
   * @property {String} model
   * @property {String} ip
   * @property {String} identification_method
   * @property {String} subdevice - device_UUID:subdevAddr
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
  static get LIST_KEY() { return 'staff_bio_all' }

  /**
   * Models keys namespace in db
   * @type {string}
   * @readonly
   */
  static get DB_NAMESPACE() { return 'staff_bio:' }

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

  /**
   * Delete model from db
   * @return {Promise} empty promise
   */
  static deleteById(uuid, skipReplica = false) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(StaffBioModel.DELETE_SCRIPT)
      if (sha) {
        StaffBioModel.DB.evalsha(sha, 1, uuid, (err, res) => {
          if (err) { reject(new Error(`Error deleting ${StaffBioModel.MODEL_DESCRIPTION} ${uuid}: ${err}`)); return }
          if (!res) { reject(new RequestError(404, `${StaffBioModel.MODEL_DESCRIPTION} ${uuid} does not exist`)) }

          if (!skipReplica) {
            replicator.replicate(StaffBioModel.DELETE_SCRIPT, [uuid], [])
              .catch(err => StaffBioModel.LOG.error(`Error replicating "${uuid}" with ${StaffBioModel.MODEL_DESCRIPTION}: ${err.message}`))
          }
          resolve()
        })
      } else {
        reject(new Error(`${StaffBioModel.MODEL_DESCRIPTION} sha1 was not found`))
      }
    })
  }

  /** @type {String} */
  get audit_name() {
    return `Биометрия персонала ${super.uuid}`;
  }
}

module.exports = StaffBioModel
