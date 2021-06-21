/**
 * Osdp lines backup module
 * @module nosql/osdp-lines-backup
 * @see OsdpLinesBackupModel
 */

const path = require('path')
const intel = require('intel')
const config = require('config')
const dbManager = require(path.join(__dirname, '../util/redis-manager'))
const LuaReader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))

const log = intel.getLogger('REST.MODEL.OSDP_LINES_BACKUP')
const db = dbManager.createConnection(config.redis_config, log)

class OsdpLinesBackupModel {

  static get DB_KEY() { return 'osdp_lines_backup' }

  static get TYPE() { return 'osdp_lines_backup' }

  static get LIST_KEY() { return 'osdp_lines_backup_controllers' }

  static delete() {
    const dummy = new OsdpLinesBackupModel()
    return dummy.delete()
  }

  static update(data) {
    const dummy = new OsdpLinesBackupModel()
    return dummy.update(data)
  }

  static async read() {
    const controllers = await new Promise((resolve, reject) => {
      db.lrange(this.LIST_KEY, 0, -1, (err, res) => {
        if (err) { reject(new Error(`Error reading backupers list: ${err}`)) }
        else { resolve(res || []) }
      })
    })

    const backupers = []

    const multi = db.multi()
    controllers.forEach(controller => {
      const data = { controller }
      backupers.push(data)
      multi.hgetall(`osdp_lines_backup:${controller}:line_1`, (err, res) => {
        if (err) { log.error(`Error reading line 1 backup for ${controller}: ${err}`) }
        else if (res) {
          data.line_1 = res
          data.line_1.line = Number.parseInt(data.line_1.line, 10)
        }
      })
      multi.hgetall(`osdp_lines_backup:${controller}:line_2`, (err, res) => {
        if (err) { log.error(`Error reading line 2 backup for ${controller}: ${err}`) }
        else if (res) {
          data.line_2 = res
          data.line_2.line = Number.parseInt(data.line_2.line, 10)
        }
      })
    })

    let mainHash = {}
    multi.hgetall(this.DB_KEY, (err, res) => {
      if (err) { log.error(`Error reading main hash from db: ${err}`) }
      else {
        mainHash = res || { rev_id: 0 }
      }
    })

    return new Promise((resolve, reject) => {
      multi.exec(err => {
        if (err) { reject(new Error(`Error reading backup data: ${err}`)) }
        else { resolve(new OsdpLinesBackupModel({ backupers, ...mainHash })) }
      })
    })
  }

  static async readAllIds() {
    return Promise.resolve(['dummy_id'])
  }

  static async readAll() {
    return [await this.read()]
  }

  static async readList() {
    return [await this.read()]
  }

  constructor(data) {
    this.data_ = data
  }

  /** @type {number|string} */
  get rev_id() { return this.data_.rev_id }

  async update(data) {
    const sha = LuaReader.getScriptSha('osdp-lines-backup/update.lua')
    if (!sha) { throw new Error('Update script not loaded') }

    data.rev_id = (await this.readRevision()) + 1

    const dataStr = JSON.stringify(data)
    return new Promise((resolve, reject) => {
      db.evalsha(sha, 1, dataStr, err => {
        if (err) { reject(new Error(`Error evaluating update script: ${err}`)) }
        else {
          replicator.replicate('osdp-lines-backup/update.lua', [dataStr])
            .catch(err => log.error(`Error replicating osdp config update: ${err.message}`))
          this.data_ = data
          replicator.onRedundancyUpdate()
          resolve()
        }
      })
    })
  }

  create() {
    return this.update(this.data_)
  }

  delete() {
    return this.update({ backupers: [] })
  }

  /**
   * Read model revision id from db
   * @param  {string|number} id - model id
   * @return {Promise<number>}      promise with revision id
   */
  readRevision() {
    return new Promise((resolve, reject) => {
      db.hget(this.constructor.DB_KEY, 'rev_id', (err, res) => {
        if (err) { reject(new Error(`Error reading revision: ${err}`)) }
        else { resolve(Number.parseInt(res || 0), 10) }
      })
    })
  }

  /**
   * Set model replication revision
   * @param {number|string} revision - model revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset(this.constructor.DB_KEY, 'rev_id', revision, err => {
        if (err) { reject(new Error(`Error setting revision: ${err}`)) }
        else { resolve() }
      })
    })
  }

  /**
   * Get model data as JSON object
   * @returns {object}
   */
  json() {
    delete this.data_.rev_id
    return this.data_
  }
}

module.exports = OsdpLinesBackupModel