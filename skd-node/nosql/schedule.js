/**
 * Scheduel model module
 * @module nosql/schedule
 * @see ScheduleModel
 */

const redis = require('redis')
const config = require('config')
const intel = require('intel')
const path = require('path')
const RequestError = require(path.join(__dirname, '../util/request-error'))

const log = intel.getLogger('REST.MODEL.SCHEDULE')
const db = redis.createClient(config.redis_main)

db.on('error', err => { log.error(`Redis error: ${err}`) })

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
})

/**
 * @class ScheduleModel implements three year schedule
 * @alias ScheduleModel
 */
class ScheduleModel {
  /**
   * @typedef ScheduleModel.Calendar
   * @type {Object}
   * @property {Number} year - calendar year
   * @property {Object} calendar - {date -> workday/holiday} map
   */

  /**
   * @typedef ScheduleModel.ScheduleParameters
   * @type {Object}
   * @property {String} uuid
   * @property {String} name
   * @property {ScheduleModel.Calendar[]} calendars - schedule calendars for three years in
   */

  /**
   * Audit object type
   * @type {string}
   * @readonly
   */
  static get TYPE() { return 'schedules' }

  /**
   * Read all schedules from database
   * @return {Promise<ScheduleModel[]>} promise with array of all existing schedules
   */
  static async readAll() {
    const uuids = await new Promise((resolve, reject) => {
      db.lrange('schedules_all', 0, -1, (err, results) => {
        if (err) { reject(new Error(`Error getting ${name} list: ${err}`)); return }
        resolve(results)
      })
    })

    const schedules = await Promise.all(uuids.map(uuid => ScheduleModel.findById(uuid)))
    return schedules.filter(schedule => schedule !== null)
  }

  /**
   * Find schedule in db by UUID
   * @param  {string} uuid
   * @return {Promise<ScheduleModel|null>}      promise with found schedule or null
   */
  static async findById(uuid) {
    const multi = db.multi()

    const data = {
      'uuid': uuid,
      name: '',
      start_year: 2019,
      calendars: [],
      intervals: []
    }

    multi.hmget(`schedule:data:${uuid}`, 'name', 'start_year', (err, res) => {
      if (err) { log.error(`Error getting schedule ${uuid} name: ${err}`) }
      else {
        data.name = res[0]
        data.start_year = parseInt(res[1])
      }
    })
    multi.lrange(`schedule:int:${uuid}`, 0, -1, (err, res) => {
      if (err) { log.error(`Error getting schedule ${uuid} time intervals: ${err}`) }
      else {
        data.intervals = res
      }
    })

    const schedule = await new Promise((resolve, reject) => {
      multi.exec((err, results) => {
        if (err) {
          reject(new Error(`Error reading schedule ${uuid} from redis: ${err}`))
        } else {
          for (let res of results) {
            if (res instanceof redis.RedisError) {
              reject(new Error(`Error reading schedule ${uuid}: ${res}`))
              return
            }

            if (data.name) {
              resolve(new ScheduleModel(data))
            } else {
              resolve(null)
            }
          }
        }
      })
    })

    if (!schedule) { return null }

    // Read calendars
    const promises = []
    for (let i = data.start_year; i < data.start_year + 3; ++i) {
      promises.push(new Promise((resolve, reject) => {
        db.hgetall(`schedule:calendar:${i}:${uuid}`, (err, res) => {
          if (err) {
            reject(new Error(`Error getting schedule ${uuid} calendar ${i}: ${err}`))
          }
          else {
            resolve(res)
          }
        })
      }))
    }

    const calendars = await Promise.all(promises)
    calendars.forEach((calendar, idx) => {
      schedule.data_.calendars.push({ year: data.start_year + idx, calendar: calendar })
    })

    return schedule
  }

  /**
   * Create new schedule model object
   * @param {ScheduleModel.ScheduleParameters} data - schedule parameters or null
   */
  constructor(data) {
    /**
     * Schedule model internal data
     * @type {object}
     */
    this.data_ = data

    if (data.intervals.length && typeof data.intervals[0] === 'object') {
      const newIntervals = []
      data.intervals.forEach(interval => {
        newIntervals.push(interval.from)
        newIntervals.push(interval.to)
      })
      this.data_.intervals = newIntervals
    }
  }

  /**
   * @type string
   * @readonly
   */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get name() { return this.data_.name }

  /** @type {obejct[]} */
  get calendars() { return this.data_.calendars }

  /** @type {obejct[]} */
  get intervals() { return this.data_.intervals }

  /** @type {string} */
  set name(value) { this.data_.name = value }

  /** @type {obejct[]} */
  set calendars(value) { this.data_.calendars = value }

  /** @type {obejct[]} */
  set intervals(value) { this.data_.intervals = value }

  /** @type {number} */
  set start_year(value) { this.data_.start_year = value }

  /**
   * Record schedule data to db. Uses precreated multi if specified
   * @param  {object} [multi] - redis multi object to write to db
   * @return {Promise}       empty promise
   */
  record(multi) {
    if (!multi) { multi = db.multi() }

    // Write UUID, name and start year
    multi.hmset(`schedule:data:${this.uuid}`, { uuid: this.uuid, name: this.name, start_year: this.calendars[0].year }, err => {
      if (err) { log.error(`Error recording schedule ${this.uuid} UUID and name: ${err}`) }
    })

    // Wrtite time intervals
    multi.del(`schedule:int:${this.uuid}`, err => {
      if (err) { log.error(`Error deleting schedule ${this.uuid} intervals: ${err}`) }
    })
    this.data_.intervals.forEach(interval => {
      multi.rpush(`schedule:int:${this.uuid}`, interval, err => {
        if (err) { log.error(`Error recording schedule ${this.uuid} intervals: ${err}`) }
      })
    })

    // Write work/holiday calendars
    this.calendars.forEach(calendar => {
      multi.del(`schedule:calendar:${calendar.year}:${this.uuid}`, err => {
        if (err) { log.error(`Error deleting schedule ${this.uuid} calendar: ${err}`) }
      })
      multi.hmset(`schedule:calendar:${calendar.year}:${this.uuid}`, calendar.calendar, err => {
        if (err) { log.error(`Error recording schedule ${this.uuid} calendar ${calendar.year}: ${err}`) }
      })
    })

    // Execute
    return new Promise((resolve, reject) => {
      multi.exec((err, results) => {
        if (err) {
          reject(new Error(`Error writing schedule ${this.uuid} to redis: ${err}`))
        } else {
          for (let res of results) {
            if (res instanceof redis.RedisError) {
              reject(new Error(`Error writing schedule ${this.uuid} to redis: ${res}`))
              return
            }
          }
          resolve()
        }
      })
    })
  }

  /**
   * Create new schedule in db. If schedule already exists, returns 409 error
   * @return {Promise} empty promise
   */
  async create() {
    await new Promise((resolve, reject) => {
      db.exists(`schedule:data:${this.uuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error checking schedule ${uuid} for existance: ${err}`))
        } else {
          if (res === 1) {
            reject(new RequestError(409, `Schedule ${uuid} already exists`))
          } else {
            resolve()
          }
        }
      })
    })

    // Add to staff list
    const multi = db.multi()
    multi.rpush('schedules_all', this.uuid, err => {
      if (err) { log.error(`Error adding schedule ${this.uuid} to schedules list: ${err}`) }
    })
    return this.record(multi)
  }

  /**
   * Delete schedule from db
   * @return {Promise} empty promise
   */
  delete() {
    const multi = db.multi()
    multi.lrem('schedules_all', 1, this.uuid, err => {
      if (err) { log.error(`Error removing schedule ${this.uuid} from schedules list: ${err}`) }
    })

    multi.del(`schedule:data:${this.uuid}`, err => {
      if (err) { log.error(`Error removing schedule ${this.uuid} hash: ${err}`) }
    })
    multi.del(`schedule:int:${this.uuid}`, err => {
      if (err) { log.error(`Error deleting schedule ${this.uuid} intervals: ${err}`) }
    })

    this.calendars.forEach(calendar => {
      multi.del(`schedule:calendar:${calendar.year}:${this.uuid}`, err => {
        if (err) { log.error(`Error deleting schedule ${this.uuid} calendar ${calendar.year}: ${err}`) }
      })
    })

    return new Promise((resolve, reject) => {
      multi.exec((err, results) => {
        if (err) { reject(new Error(`Error deleting schedule ${this.uuid}: ${err}`)) }
        else {
          for (let res of results) {
            if (res instanceof redis.RedisError) {
              reject(new Error(`Error deleting schedule ${this.uuid}: ${res}`))
              return
            }

            resolve()
          }
        }
      })
    })
  }

  /**
   * Update schedule data
   * @param  {ScheduleModel.ScheduleParameters} data - new parameters
   * @return {Promise}      empty promise
   */
  update(data) {
    const multi = db.multi()

    this.name = data.name
    this.intervals = []
    data.intervals.forEach(interval => {
      this.intervals.push(interval.from, interval.to)
    })

    this.calendars.forEach(calendar => {
      multi.del(`schedule:calendar:${calendar.year}:${this.uuid}`, err => {
        if (err) { log.error(`Error deleting schedule ${this.uuid} calendar ${calendar.year}: ${err}`) }
      })
    })
    this.start_year = data.calendars[0].year
    this.calendars = data.calendars

    return this.record(multi)
  }

  /**
   * Return JSON representation of schedule model
   * @return {ScheduleParameters} - schedule model as JSON
   */
  json() {
    const ret = {
      uuid: this.data_.uuid,
      name: this.data_.name,
      calendars: this.data_.calendars,
      intervals: []
    }

    for (let i = 0; i < this.data_.intervals.length; i += 2) {
      ret.intervals.push({
        from: this.data_.intervals[i],
        to: this.data_.intervals[i+1]
      })
    }

    return ret
  }
}

module.exports = ScheduleModel
