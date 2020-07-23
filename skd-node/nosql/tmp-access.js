/**
 * Temporary access model module
 * @module nosql/tmp-access
 */

const path = require('path')
const config = require('config')
const dbManager = require(path.join(__dirname, '../util/redis-manager'))
const BasicModelImpl = require(path.join(__dirname, './basic-model-impl'))

const log = require('intel').getLogger('REST.MODEL.TMP_ACCESS')
const db = dbManager.createConnection(config.redis_main, log)

/**
 * @class TmpAccessModel represents temporary access parameters holder
 * @extends BasicModelImpl
 * @alias TmpAccessModel
 */
class TmpAccess extends BasicModelImpl {

  /**
   * @typedef TmpAccess.AccessParams
   * @type {object}
   * @property {string}   uuid
   * @property {string}   user_uuid
   * @property {string}   interval_from   - access interval from time in format "h:mm",
   * @property {string}   interval_to     - access interval to time in format "h:mm"
   * @property {string}   date            - access date in format "dd.MM.yyyy"
   * @property {string[]} access_points   - access points for which access allowed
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
 static get TYPE() { return 'tmp_access' }

 /**
  * Models list key in db
  * @type {string}
  * @readonly
  */
 static get LIST_KEY() { return 'tmp_access_all' }

 /**
 * Models keys namespace in db
 * @type {string}
 * @readonly
 */
 static get DB_NAMESPACE() { return 'tmp_access:' }

 /**
 * Model description
 * @type {string}
 * @readonly
 */
 static get MODEL_DESCRIPTION() { return 'temporary access' }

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
 static get CREATE_SCRIPT() { return 'tmp-access/create.lua' }

 /**
  * Model update redis script
  * @type {string}
  * @readonly
  */
 static get UPDATE_SCRIPT() { return 'tmp-access/update.lua' }

 /**
  * Model deletion redis script
  * @type {string}
  * @readonly
  */
 static get DELETE_SCRIPT() { return 'tmp-access/delete.lua' }

 /**
 * Model logger name
 * @type {string}
 * @readonly
 */
 static get LOGGER_NAME() { return 'TMP_ACCESS' }

 /**
 * Model name property
 * @type {string}
 * @readonly
 */
 static get NAME_PROP() { return 'date' }

 /**
  * Create new instance of TmpAccess from raw model data
  * @param {TmpAccess.AccessParams} data - raw model data
  */
 constructor(data) {
   super(data)
 }

 onRead() {
   return new Promise((resolve, reject) => {
     db.lrange(`${this.constructor.DB_NAMESPACE}${this.uuid}:points`, 0, -1, (err, res) => {
       if (err) { reject(new Error(`Error reading temporary access points from db: ${err}`)) }
       else { this.data_.access_points = res || []; resolve() }
     })
   })
 }
}

module.exports = TmpAccess
