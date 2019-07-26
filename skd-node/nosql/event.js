/**
 * Event model abstraction and default implementation
 * @module nosql/event
 * @see EventModel
 */
const path = require('path')
const redis = require('redis')
const intel = require('intel')
const config = require('config')
const Util = require(path.join(__dirname, './util'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))

const log = intel.getLogger('REST.MODEL.EVENT')
const db = redis.createClient(config.redis_journal)

db.on('error', err => { log.error(`Redis error: ${err}`) })

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
})

/**
 * @class EventModel represents event model
 * @alias EventModel
 */
class EventModel {
  /**
   * Read all events from db
   * @return {Promise<EventModel[]>} promise with all events
   */
  static readAll() {
    return Util.scanModels(db, `${this.TYPE}_event:`, this, 'event')
  }

  /**
   * Find events happened in specified time interval
   * @param  {number} from - UTC unix timestamp in milliseconds to search from (inclusive)
   * @param  {number} to   - UTC unix timestamp in milliseconds to search to (inclusive)
   * @return {Promise<EventModel[]>}      promise with found events
   */
  static findByTimeInterval(from, to) {
    return Util.readZscoreModels(db, `${this.TYPE}_event:`, this.TYPE, from, to, this, `${this.TYPE} event`)
  }

  /**
   * Search event by it's UUID
   * @param  {string} uuid
   * @return {Proimse<EventModel|null>}      promise with found event or null
   */
  static findById(uuid) {
    return Util.readModel(db, `${this.TYPE}_event:${uuid}`, this, `${this.TYPE} event`)
  }

  /**
   * Find events UUIDs happened in specified time interval
   * @param  {number} from - UTC unix timestamp in milliseconds to search from (inclusive)
   * @param  {number} to   - UTC unix timestamp in milliseconds to search to (inclusive)
   * @return {Promise<string[]>}      promise found events UUIDs
   */
  static findIdsByTimeInterval(from, to) {
    return Util.zscore(db, this.TYPE, from, to, `${this.TYPE}`)
  }

  /**
   * Delete events by time interval
   * @param  {number} from - UTC unix timestamp in milliseconds to search from (inclusive)
   * @param  {number} to   - UTC unix timestamp in milliseconds to search to (inclusive)
   * @return {Promise<number>}      promise with number of deleted events
   */
  static async deleteByTimeInterval(from, to) {
    const ids = await this.findIdsByTimeInterval(from ,to)
    await this.deleteGroup(ids)
    return ids.length
  }

  /**
   * Delete event by it's UUID
   * @param  {string} uuid
   * @return {Promise}      empty promise
   */
  static deleteById(uuid) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('event/delete.lua')
      if (sha) {
        db.evalsha(sha, 1, uuid, this.TYPE, (err, res) => {
          if (err) { reject(new Error(`Error deleting ${this.TYPE} event ${uuid}: ${err}`)); return }
          if (res) {
            replicator.replicate('event/delete.lua', [uuid], [this.TYPE])
              .catch(err => log.error(`Error replicating 'event/delete.lua': ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(404, `${this.TYPE} event ${uuid} does not exist exists`))
          }
        })
      } else {
        reject(new Error(`'event/delete.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Delete events group by thier UUIDs
   * @param  {string[]} uuids
   * @return {Promise}       empty promise
   */
  static deleteGroup(uuids) {
    const promises = uuids.map(uuid => {
      return this.deleteById(uuid)
    })

    return Promise.all(promises)
  }

  /**
   * Construct new event model instance
   * @param {object} params - event parameters
   */
  constructor(params) {
    this.data_ = params
    this.data_.timestamp = parseInt(this.data_.timestamp)
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /**
   * Delete event from db
   * @return {Promise} empty promise or error
   */
  delete() {
    return this.constructor.deleteById(this.uuid)
  }

  /**
   * Get JSON representation of event
   * @return {object} event as json object
   */
  json() {
    return this.data_
  }
}

module.exports = EventModel
