/**
 * Scheduel model module
 * @module nosql/schedule
 * @see ScheduleModel
 */

const redis = require('redis')
const config = require('config')
const intel = require('intel')
const path = require('path')
const Util = require(path.join(__dirname, './util'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const { DateTime, FixedOffsetZone } = require('luxon')

const log = intel.getLogger('REST.MODEL.SCHEDULE')
const db = redis.createClient(config.redis_main)

db.on('error', err => { log.error(`Redis error: ${err}`) })

// Sanely close redis connections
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
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'schedules_all' }

  /**
 * Model logger name
 * @type {string}
 * @readonly
 */
 static get LOGGER_NAME() { return 'SCHEDULES' }

 /**
 * Model description
 * @type {string}
 * @readonly
 */
  static get MODEL_DESCRIPTION() { return 'schedule' }

  /**
   * Get all schedules UUIDs
   * @return {Promise<string[]>} - schedules UUIDs list
   */
  static readAllIds() {
    return Util.readModelList(db, 'schedules_all')
  }

  /**
   * Read all schedules from database
   * @return {Promise<ScheduleModel[]>} promise with array of all existing schedules
   */
  static async readAll() {
    const uuids = await new Promise((resolve, reject) => {
      db.lrange('schedules_all', 0, -1, (err, results) => {
        if (err) { reject(new Error(`Error getting schedules list: ${err}`)); return }
        resolve(results)
      })
    })

    const schedules = await Promise.all(uuids.map(uuid => ScheduleModel.findById(uuid)))
    return schedules.filter(schedule => schedule !== null)
  }

  /**
   * Read list of schedules
   * @param  {string[]} schedules - schedules UUIDs list
   * @return {Promise<ScheduleModel[]>}       promise with read models array
   */
  static async readList(schedules) {
    const models = await Promise.all(schedules.map(uuid => ScheduleModel.findById(uuid)))
    return models.filter(schedule => schedule !== null)
  }

  /**
   * Find schedule in db by UUID
   * @param  {string} uuid
   * @return {Promise<ScheduleModel|null>}      promise with found schedule or null
   */
  static async findById(uuid) {
    const multi = db.multi()

    const data = {
      uuid,
      name: '',
      start_year: 2019,
      calendars: [],
      access_intervals: {},
      num_intervals: 4
    }

    multi.hmget(`schedule:data:${uuid}`, 'name', 'start_year', 'num_intervals', 'rev_id', (err, res) => {
      if (err) { log.error(`Error getting schedule ${uuid} name: ${err}`) }
      else {
        data.name = res[0]
        data.start_year = Number.parseInt(res[1], 10)
        data.num_intervals = res[2]
        data.rev_id = res[3]
      }
    })

    for (let i = 0; i < 4; ++i) {
      multi.lrange(`schedule:int:${i}:${uuid}`, 0, -1, (err, res) => {
        if (err) { log.error(`Error getting schedule ${uuid} time intervals: ${err}`) }
        else {
          const tmp = []
          for (let j = 0; j < res.length; j += 2) {
            tmp.push({ from: res[j], to: res[j+1] })
          }
          data.access_intervals[i.toString()] = tmp
        }
      })
    }

    const schedule = await new Promise((resolve, reject) => {
      multi.exec((err, results) => {
        if (err) {
          reject(new Error(`Error reading schedule ${uuid} from redis: ${err}`))
        } else {
          for (const res of results) {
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

    for (let i = 4; i < schedule.num_intervals; ++i) {
      await new Promise((resolve, reject) => {
        db.lrange(`schedule:int:${i}:${uuid}`, 0, -1, (err, res) => {
          if (err) { reject(new Error(`Error getting schedule ${uuid} additional time intervals: ${err}`)) }
          else {
            const tmp = []
            for (let j = 0; j < res.length; j += 2) {
              tmp.push({ from: res[j], to: res[j+1] })
            }
            schedule.access_intervals[i.toString()] = tmp
            resolve()
          }
        })
      })
    }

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

  static async checkInSchedule(uuid) {
    const multi = this.mainDb_.multi()
    const now = DateTime.local().setZone(FixedOffsetZone.instance(process.env.TZ_OFFSET))
    let dayType = '0'
    let numIntervals = 4
    const intervals = {
      '0': [],
      '1': [],
      '2': [],
      '3': []
    }
    multi.hget(`schedule:calendar:${now.year}:${uuid}`, `${now.day}.${now.month}`, (err, res) => {
      if (err) {
        this.log_.error(`Error getting schedule ${uuid} calendar: ${err}`)
        return
      }
      dayType = res
    })
    multi.hget(`schedule:data:${uuid}`, 'num_intervals', (err, res) => {
      if (err) {
        this.log_.error(`Error getting schedule intervals number: ${err}`)
        return
      }
      numIntervals = Number.parseInt(res || 4, 10)
    })
    for (let i = 0; i < 4; ++i) {
      multi.lrange(`schedule:int:${i}:${uuid}`, 0, -1, (err, res) => {
        if (err) {
          this.log_.error(`Error getting schedule ${uuid} intervals for daytype ${i}: ${err}`)
          return
        }
        const type = i.toString()
        for (let j = 0; j < res.length; j += 2) {
          intervals[type].push({ from: res[j], to: res[j + 1] })
        }
      })
    }

    await new Promise((resolve, reject) => {
      multi.exec((err, results) => {
        if (err) {
          reject(new Error(`Error getting schedule ${uuid} data: ${err}`))
          return
        }

        for (const res of results) {
          if (res instanceof redis.RedisError) {
            reject(new Error(`Error getting schedule ${uuid} data: ${res}`))
          }
        }

        resolve()
      })
    })

    // Read additional intervals
    const intDayType = Number.parseInt(dayType, 10)
    if (Number.isNaN(intDayType) || (intDayType > 3 && numIntervals < intDayType + 1)) {
      return false
    }

    await new Promise((resolve, reject) => {
      this.mainDb_.lrange(`schedule:int:${dayType}:${uuid}`, 0, -1, (err, res) => {
        if (err) {
          reject(new Error(`Error reading schedule ${uuid} additional interval ${dayType}: ${err}`))
          return
        }
        intervals[dayType] = []
        for (let j = 0; j < res.length; j += 2) {
          intervals[dayType].push({ from: res[j], to: res[j + 1] })
        }
        resolve()
      })
    })

    let hasAccess = false
    const ints = intervals[dayType]

    // Check now is in permitted interval
    const zone = FixedOffsetZone.instance(process.env.TZ_OFFSET)
    for (const int of ints) {
      const from = DateTime.fromFormat(int.from, 'h:mm', { zone })
      const to = DateTime.fromFormat(int.to, 'h:mm', { zone })
      if (!to.isValid || !from.isValid) {
        continue
      }
      if (from <= now && now <= to) {
        hasAccess = true
        break
      }
    }

    return hasAccess
  }

    /**
   * Check that access is in schedule
   * @param  {string} uuid - schedule UUID
   * @return {Promise<boolean>}   alert state  - yes or no
   */
  static async checkScheduleAlert(userUuid) {
    const [profileUuid] = await new Promise((resolve, reject) => {
      this.mainDb_.hmget(`token:${userUuid}`, 'access_profile', (err, res) => {
        if (err) {
          reject(new Error(`Error getting user ${userUuid} profile: ${err}`))
        } else {
          resolve(res)
        }
      })
    })

    const profilePoints = await new Promise((resolve, reject) => {
      this.mainDb_.hgetall(`access_profile_points:${profileUuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error getting profile ${profileUuid} access points: ${err}`))
        } else {
          resolve(res)
        }
      })
    })

    let isAlert = false
    if (profilePoints) {
      const schedules = Object.values(profilePoints)
      for (let i = 0; i < schedules.length; i++) {
        const inSchedule = await this.checkInSchedule(schedules[i])
        if (!inSchedule) {
          isAlert = true
        }
      }
    }

    return isAlert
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
  }

  /** @type {string} */
  get id() { return this.data_.uuid }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get name() { return this.data_.name }

  /** @type {obejct[]} */
  get calendars() { return this.data_.calendars }

  /** @type {number} */
  get num_intervals() { return Number(this.data_.num_intervals || 4) }

  /** @type {obejct[]} */
  get access_intervals() { return this.data_.access_intervals }

  /** @type {string} */
  set name(value) { this.data_.name = value }

  /** @type {obejct[]} */
  set calendars(value) { this.data_.calendars = value }

  /** @type {obejct[]} */
  set access_intervals(value) { this.data_.access_intervals = value }

  /** @type {number} */
  set start_year(value) { this.data_.start_year = value }

  /** @type {number|string|undefined} */
  get rev_id() { return this.data_.rev_id }

  /**
   * Set data replication revision
   * @param {number|string} revision - schedule revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset('schedule:data:' + this.uuid, 'rev_id', revision, err => {
        if (err) { return reject(new Error(`Error setting revision to schedule ${this.uuid}: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Create new schedule in db. If schedule already exists, returns 409 error
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('schedule/create.lua')
      if (sha) {
        this.data_.num_intervals = Object.keys(this.access_intervals).length
        const dataStr = JSON.stringify(this.data_)
        db.evalsha(sha, 1, this.uuid, dataStr, (err, res) => {
          if (err) { reject(new Error(`Error creating schedule ${this.uuid}: ${err}`)); return }
          if (!res) { reject(new RequestError(409, `Schedule ${this.uuid} already exists`)); return }

          replicator.replicate('schedule/create.lua', [this.uuid], [dataStr])
            .catch(err => log.error(`Error replicating 'schedule/create.lua': ${err.message}`))

          resolve()
        })
      } else {
        reject(new Error(`'schedule/create.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Delete schedule from db
   * @return {Promise} empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('schedule/delete.lua')
      if (sha) {
        this.data_.num_intervals = Object.keys(this.access_intervals).length
        db.evalsha(sha, 1, this.uuid, (err, res) => {
          if (err) { reject(new Error(`Error deleting schedule ${this.uuid}: ${err}`)); return }
          if (res) {
            replicator.replicate('schedule/delete.lua', [this.uuid])
              .catch(err => log.error(`Error replicating 'schedule/delete.lua': ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(404, `Schedule ${this.uuid} does not exist exists`))
          }
        })
      } else {
        reject(new Error(`'schedule/delete.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Update schedule data
   * @param  {ScheduleModel.ScheduleParameters} data - new parameters
   * @return {Promise}      empty promise
   */
  update(data) {
    const oldStartYear = this.data_.start_year
    this.name = data.name
    this.access_intervals = data.access_intervals
    this.start_year = data.calendars[0].year
    this.calendars = data.calendars
    this.data_.num_intervals = Object.keys(this.access_intervals).length
    this.data_.rev_id = Number.parseInt(this.data_.rev_id, 10) + 1

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('schedule/update.lua')
      if (sha) {
        const dataStr = JSON.stringify(this.data_)
        db.evalsha(sha, 1, this.uuid, dataStr, oldStartYear, (err, res) => {
          if (err) { reject(new Error(`Error updating schedule ${this.uuid}: ${err}`)); return }
          if (!res) { reject(new RequestError(404, `Schdeule ${this.uuid} does not exist`)); return }

          replicator.replicate('schedule/update.lua', [this.uuid], [dataStr, oldStartYear])
            .catch(err => log.error(`Error replicating 'schedule/update.lua': ${err.message}`))
          resolve()
        })
      } else {
        reject(new Error(`'schedule/update.lua' sha1 was not found`))
      }
    })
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
      access_intervals: this.data_.access_intervals
    }

    return ret
  }
}

module.exports = ScheduleModel
