/**
 * Temporary access model module
 * @module nosql/tmp-access
 */

const path = require('path')
const config = require('config')
const { DateTime } = require('luxon')
const dbManager = require(path.join(__dirname, '../util/redis-manager'))
const BasicModelImpl = require(path.join(__dirname, './basic-model-impl'))
const Util = require(path.join(__dirname, './util'))

const log = require('intel').getLogger('REST.MODEL.TMP_ACCESS')
const db = dbManager.createConnection(config.redis_main, log)

/**
 * @class TmpAccessModel represents temporary access parameters holder
 * @extends BasicModelImpl
 * @alias TmpAccessModel
 */
class TmpAccessModel extends BasicModelImpl {

  /**
   * @typedef TmpAccessModel.AccessParams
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
 static get AUDIT_NAME_PROP() { return 'audit_name' }

 /**
  * Create new instance of TmpAccess from raw model data
  * @param {TmpAccessModel.AccessParams} data - raw model data
  */
 constructor(data) {
   super(data)
   this.data_.exp = this.data_.exp || DateTime.fromFormat(data.date, 'dd.MM.yyyy', { zone: 'UTC' }).endOf('day').toMillis()
 }

 /** @type{string} */
 get audit_name() { return 'Временный пропуск на ' + this.data_.date }
 /** @type {string} */
 get user_uuid() { return this.data_.user_uuid }
 /** @type {string} */
 get date() { return this.data_.date }

 /** @type {string} */
 set user_uuid(value) { this.data_.user_uuid = value }
 /** @type {string} */
 set date(value) { this.data_.date = value }

 update(data) {
   data.exp = DateTime.fromFormat(data.date, 'dd.MM.yyyy', { zone: 'UTC' }).endOf('day').toMillis()
   return super.update(data)
 }

 /**
  * Find model by keys
  * @param  {string} foreignNamespace
  * @param  {array<string|number>} keys
  * @return {Promise<BasicModelImpl|null>}       promise with found model instance or null
  */
 static async findByForeignKeys(foreignNamespace, keys) {
   let models = await Util.readModelsByForeignKeys(TmpAccessModel.DB, foreignNamespace, keys, TmpAccessModel, TmpAccessModel.MODEL_DESCRIPTION, TmpAccessModel.DB_NAMESPACE)
   await Promise.all(models.map(model => model.onRead()))
   return models;
 }

 onRead() {
   return new Promise((resolve, reject) => {
     db.lrange(`${this.constructor.DB_NAMESPACE}${this.uuid}:points`, 0, -1, (err, res) => {
       if (err) { reject(new Error(`Error reading temporary access points from db: ${err}`)) }
       else { this.data_.access_points = res || []; resolve() }
     })
   })
 }

 json() {
   delete this.data_.exp
   return super.json()
 }
}

// Setup auto cleanup
async function cleanupOld() {
  try {
    let dt = DateTime.local()
    dt = DateTime.utc(dt.year, dt.month, dt.day, dt.hour, dt.minute, dt.second, dt.millisecond).minus({ days: 3 })
    let old = []
    let deleted = 0
    do {
      old = await Util.zscore(db, 'tmp_access_by_ts', 0, dt.toMillis(), 100, 'temporary access')
      for (const id of old) {
        await TmpAccessModel.deleteById(id, false)
        ++deleted
      }
    } while(old.length)
    log.info(`Successfully deleted ${deleted} old temporary access units`)
  } catch (err) { log.error(`Error deleting old temporary access: ${err.message}`) }
}
const timer = setInterval(cleanupOld, 24*60*60*1000)
process.on('SkdClose', () => clearInterval(timer))
setTimeout(cleanupOld, 30000)

module.exports = TmpAccessModel
