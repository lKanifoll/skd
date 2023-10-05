/**
 * Event model abstraction and default implementation
 * @module nosql/event
 * @see EventModel
 */
const path = require('path')
const intel = require('intel')
const config = require('config')
const Util = require(path.join(__dirname, './util'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))

const log = intel.getLogger('REST.MODEL.EVENT')
const db = dbManager.createConnection(config.redis_journal, log)

/**
 * @class EventModel represents event model
 * @alias EventModel
 */
class EventModel {

  /**
   * Read all events UUIDs
   * @return {Promise<string[]>} events UUIDs
   */
  static readAllIds() {
    return Util.zlist(db, `${this.TYPE}`)
  }

  /**
   * Read all events from db
   * @return {Promise<EventModel[]>} promise with all events
   */
  static readAll() {
    return Util.scanModels(db, `${this.TYPE}_event:`, this, `${this.TYPE} event`)
  }

  /**
   * Read events list
   * @param  {string[]} events - events UUIDs list
   * @return {Promise<EventModel[]>}       promise with read models array
   */
  static readList(events) {
    return Util.readModels(db, events.map(uuid => `${this.TYPE}_event:${uuid}`), this, `${this.TYPE} event`)
  }

  /**
   * Read events search result page
   * @param  {number}  from     - UTC unix timestamp in milliseconds to search from
   * @param  {number}  pageSize - max events in page
   * @param  {string}  cursor   - points to next event UUID to proceed search from
   * @return {Promise}          promise with search results
   */
  static async readPage(from, pageSize, cursor) {
    const search = await new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('event/read-page.lua')
      if (sha) {
        db.evalsha(sha, 1, this.TYPE, from, pageSize, cursor, (err, res) => {
          if (err) { return reject(new Error(`Error reading ${this.TYPE} events page: ${err}`)) }

          const events = []
          for (let i = 0; i < res.length - 1; ++i) {
            events.push(res[i])
          }
          resolve({ cursor: res[res.length - 1] || '', events })
        })
      } else {
        reject(new Error(`'event/read-page.lua' sha1 was not found`))
      }
    })

    if (search.events.length) {
      search.events = await this.readList(search.events)
    }

    search.page_size = pageSize

    return search
  }

  static get DESCRIPTION_MAP(){
    const dscr = this.EVENTS_DESCRIPTION
    const map = new Map()
    dscr.forEach(item => {
      const { type, reason, description } = item
      if(!map.has(type)){
        map.set(type, new Map())
      }
      map.get(type).set(reason, description)
    })

    return map
  }

  /**
   * @typedef EventModel.SearchResults
   * @type {object}
   * @property {EventModel[]} events - found events
   * @property {string} cursor       - cursor to proceed search
   */

  /**
   * Find events happened in specified time interval
   * @param  {number} from      - UTC unix timestamp in milliseconds to search from (inclusive)
   * @param  {number} to        - UTC unix timestamp in milliseconds to search to (inclusive)
   * @param  {number} pageSize  - maximum amount of found events to be returned
   * @param  {string} [cursor]  - event UUID to proceed search from
   * @return {Promise<EventModel[]>}      promise with found events
   */
  static async findByTimeInterval(from, to, pageSize, cursor) {
    if (!cursor) {
      const events = await Util.readZscoreModels(db, `${this.TYPE}_event:`, this.TYPE, from, to, pageSize + 1, this, `${this.TYPE} event`)
      if (events.length < pageSize + 1) {
        return { events, cursor: '' }
      } else {
        cursor = events[events.length - 1].uuid
        events.length -= 1
        return { events, cursor }
      }
    } else {
      return await this.readPage(from, pageSize, cursor)
    }
  }

  /**
   * Search event by it's UUID
   * @param  {string} uuid
   * @return {Promise<EventModel|null>}      promise with found event or null
   */
  static findById(uuid) {
    return Util.readModel(db, `${this.TYPE}_event:${uuid}`, this, `${this.TYPE} event`)
  }

  /**
   * Find events UUIDs happened in specified time interval
   * @param  {number|string} from - UTC unix timestamp in milliseconds to search from (inclusive) or '+/-inf'
   * @param  {number|string} to   - UTC unix timestamp in milliseconds to search to (inclusive) or '+/-inf'
   * @param  {integer} [limit] - max returned events limit
   * @return {Promise<string[]>}      promise with found events UUIDs
   */
  static findIdsByTimeInterval(from, to, limit) {
    return Util.zscore(db, this.TYPE, from, to, limit, this.TYPE)
  }

  static async userCount(from, to, userType) {
    return Util.zcount(db, `${userType}_${this.TYPE}`, from, to, this.TYPE)
  }

  /**
   * Count events UUIDs happened in specified time interval
   * @param  {number|string} from - UTC unix timestamp in milliseconds to search from (inclusive) or '+/-inf'
   * @param  {number|string} to   - UTC unix timestamp in milliseconds to search to (inclusive) or '+/-inf'
   * @return {Promise<number>}      promise with events count
   */
  static countByTimeInterval(from, to) {
    return Util.zcount(db, this.TYPE, from, to, this.TYPE)
  }

  /**
   * Record event data to db, throws error if event already exists
   * @param  {object} event - event data depending on event type
   * @return {Promise}       empty promise on success
   */
  static create(event) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('event/create.lua')
      if (sha) {
        db.evalsha(sha, 2, event.uuid, Date.now(), this.TYPE, JSON.stringify(event), (err, res) => {
          if (err) { return reject(new Error(`Error recording ${this.TYPE} event ${this.uuid}: ${err}`)) }
          if (!res) { return reject(new RequestError(409, `${this.TYPE} event ${event.uuid} already exists`)) }
          resolve()
        })
      } else {
        reject(new Error(`'event/create.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Устаналиваем Date.now() событиям c некорректной датой или временем (События у которых timestamp > Date.now() )
   * @return {Promise} empty promise on success
   */
  static async setActualDateTime() {
    const multi = db.multi()
    const now = Date.now()

    for (;;) {
      const ids = await this.findIdsByTimeInterval(now, '+inf', 500)
      const models = await this.readList(ids)

      await Promise.all(models.map(({ uuid }) =>  {
        multi.zadd(this.TYPE, now, uuid)
        multi.hset(`${this.TYPE}_event:${uuid}`, 'timestamp', now)

        return new Promise((resolve, reject) => {
          multi.exec(err => {
            if (err) {
              reject(`Error setting actual date for ${this.TYPE} event ${uuid}: ${err}`)
            }
            resolve()
          })
        })
      }))


      if(!ids.length){
        break
      }
    }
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
    this.data_.timestamp = Number.parseInt(this.data_.timestamp, 10)
    if ('request_ts' in this.data_) { this.data_.request_ts = Number.parseInt(this.data_.request_ts, 10) }
    if ('response_ts' in this.data_) { this.data_.response_ts = Number.parseInt(this.data_.response_ts, 10) }
    this.data_.tz_offset = this.data_.tz_offset ? Number.parseInt(this.data_.tz_offset, 10) : undefined
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

    /** @type {string} */
  get error_code() { return this.data_.error_code }

  /** @type {string} */
  get source() { return this.data_.source }

  /** @type {string} */
  get type() { return this.data_.type }

  /**
  *
  *  Type of access user
  *  @type {'visitor' | 'staff'}
  */
  get user_type() { return this.data_.user_type }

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
