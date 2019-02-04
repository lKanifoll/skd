/**
 * Audit event model
 * @module nosql/audit-event
 * @see AuditEventModel
 */
const path = require('path')
const redis = require('redis')
const intel = require('intel')
const config = require('config')
const Util = require(path.join(__dirname, './util'))

const log = intel.getLogger('SERVER.MODEL.AUDIT')
const db = redis.createClient(config.redis_journal)

db.on('error', err => { log.error(`Redis error: ${err}`) })

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
})

/**
 * @class AuditEventModel represents audit event model
 * @alias AuditEventModel
 */
class AuditEventModel {
  /**
   * @typedef AuditEventModel.EventParameters
   * @type {object}
   * @property {string} uuid         - event UUID
   * @property {string} type         - event type: CREATE, MODIFY, DELETE
   * @property {string} object_id    - object id on which event was triggered
   * @property {string} object_type  - event object type
   * @property {string} object_name  - object short description
   * @property {string} author_id    - event author id
   * @property {string} author_name  - event author short description
   */

  /**
   * Read all audit events from db
   * @return {Promise<AuditEventModel[]>} promise with all audit events
   */
  static readAll() {
    return Util.scanModels(db, 'audit_event:', AuditEventModel, 'audit event')
  }

  /**
   * Find events happened in specified time interval
   * @param  {number} from - unix timestamp to search from (inclusive)
   * @param  {number} to   - unix timestamp to search to (inclusive)
   * @return {Promise<AuditEventModel[]>}      promise with found audit events
   */
  static findByTimeInterval(from, to) {
    return Util.readZscoreModels(db, 'audit_event:', 'audit', from, to, AuditEventModel, 'audit event')
  }

  /**
   * Search audit event by it's UUID
   * @param  {string} uuid
   * @return {Proimse<AuditEventModel|null>}      promise with found audit event or null
   */
  static findById(uuid) {
    return Util.readModel(db, `audit_event:${uuid}`, AuditEventModel, 'audit event')
  }

  /**
   * Find events UUIDs happened in specified time interval
   * @param  {number} from - unix timestamp to search from (inclusive)
   * @param  {number} to   - unix timestamp to search to (inclusive)
   * @return {Promise<string[]>}      promise found events UUIDs
   */
  static findIdsByTimeInterval(from, to) {
    return Util.zscore(db, 'audit', from, to, 'audit')
  }

  /**
   * Delete events by time interval
   * @param  {number} from - unix timestamp to search from (inclusive)
   * @param  {number} to   - unix timestamp to search to (inclusive)
   * @return {Promise<number>}      promise with number of deleted events
   */
  static async deleteByTimeInterval(from, to) {
    const ids = await AuditEventModel.findIdsByTimeInterval(from ,to)
    await AuditEventModel.deleteGroup(ids)
    return ids.length
  }

  /**
   * Delete event by it's UUID
   * @param  {string} uuid
   * @return {Promise}      empty promise
   */
  static deleteById(uuid) {
    return new Promise((resolve, reject) => {
      db.multi()
      .del(`audit_event:${uuid}`, err => {
        if (err) { log.error(`Error deleting audit event data: ${err}`) }
      })
      .zrem('audit', uuid, err => {
        if (err) { log.error(`Error removing ${uuid} from audit list: ${err}`) }
      })
      .exec((err, results) => {
        if (err) { reject(new Error(`Error removing audit`)) }
        else {
          for (let res of results) {
            if (res instanceof redis.RedisError) {
              reject(new Error(`Error removing audit event: ${err}`))
              return
            }
          }
          resolve()
        }
      })
    })
  }

  /**
   * Delete events group by thier UUIDs
   * @param  {string[]} uuids
   * @return {Promise}       empty promise
   */
  static deleteGroup(uuids) {
    const promises = uuids.map(uuid => {
      return AuditEventModel.deleteById(uuid)
    })

    return Promise.all(promises)
  }

  /**
   * Construct new audit event model instance
   * @param {AuditEventModel.EventParameters} data - event parameters
   */
  constructor(data) {
    this.data_ = data
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /**
   * Delete audit event from db
   * @return {Promise} empty promise or error
   */
  delete() {
    return AuditEventModel.deleteById(this.uuid)
  }

  /**
   * Get JSON representation of audit event
   * @return {object} audit event as json object
   */
  json() {
    return this.data_
  }
}

module.exports = AuditEventModel
