const path = require('path')
const redis = require('redis')
const intel = require('intel')
const config = require('config')
const Util = require(path.join(__dirname, './util'))

const log = intel.getLogger('SERVER.MODEL.AUDIT')
const db = createClient(config.redis_journal)
db.on('error', err => { log.error(`Redis error: ${err}`) })

class AuditEventModel {
  static readAll() {
    return Util.scanModels(db, 'audit_event:', AuditEventModel, 'audit event')
  }

  static readByTimeInterval(start, stop) {
    return Util.readZscoreModels(db, 'audit_event:', 'audit', start, stop, AuditEventModel, 'audit event')
  }

  static findById(uuid) {
    return Util.readModel(db, `audit_event:${uuid}`, AuditEventModel, 'audit event')
  }

  static findIdsByInterval(start, stop) {
    return Util.zscore(db, 'audit', start, stop, 'audit')
  }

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

  static deleteGroup(uuids) {
    const promises = uuids.map(uuid => {
      return AuditEventModel.deleteById(uuid)
    })

    return Promise.all(promises)
  }

  constructor(data) {
    this.data_ = data
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  delete() {
    return AuditEventModel.deleteById(this.uuid)
  }

  json() {
    return this.data_
  }
}

module.exports = AuditEventModel
