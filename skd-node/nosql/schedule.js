const redis = require('redis')
const config = require('config')
const intel = require('intel')
const path = require('path')
const RequestError = require(path.join(__dirname, '../util/request-error'))
const Util = require(path.join(__dirname, './util'))

const log = intel.getLogger('SERVER.MODEL.SCHEDULE')
const db = redis.createClient(config.redis_main)

db.on('error', err => { log.error(`Redis error: ${err}`) })

class ScheduleModel {
  static get TYPE() { return 'schedules' }

  static readAll() {
    return new Promise((resolve, reject) => {
      const found = []
      Util.scan(db, '0', 'schedule:data:*', found, err => {
        if (err) { reject(new Error(`Error scanning for schedules: ${err}`)) }
        else {
          resolve(found.map(field => field.split(':')[2]))
        }
      })
    })
    .then(uuids => Promise.all(uuids.map(uuid => findById(uuid))))
    .then(schedules => schedules.filter(schedule => schedule !== null))
  }

  static findById(uuid) {
    const multi = db.multi()

    const data = {
      'uuid': uuid,
      name: '',
      calendars: [],
      intervals: []
    }

    let year = null
    multi.hmget(`schedule:data:${uuid}`, 'name', 'start_year', (err, res) => {
      if (err) { log.error(`Error getting schedule ${uuid} name: ${err}`) }
      else {
        data.name = res[0]
        year = res[1]
      }
    })
    multi.lrange(`schedule:int:${uuid}`, 0, -1, (err, res) => {
      if (err) { log.error(`Error getting schedule ${uuid} time intervals: ${err}`) }
      else {
        data.intervals = res
      }
    })

    return new Promise((resolve, reject) => {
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
    // Read calendars
    .then(schedule => {
      if (!schedule) { return null }
      else {
        const promises = []
        for (let i = year; i < year + 3; ++i) {
          promises.push(new Promise((resolve, reject) => {
            db.hgetall(`schedule:calendar:${i}:${uuid}`, (err, res) => {
              if (err) {
                // log.error(`Error getting schedule ${uuid} calendar ${i}: ${err}`)
                reject(new Error(`Error getting schedule ${uuid} calendar ${i}: ${err}`))
              }
              else {
                resolve(res)
              }
            })
          }))
        }

        return Promise.all(promises).then(calendars => {
          calendars.forEach((calendar, idx) => {
            schedule.data_.calendars.push({ year: year + idx, calendar: calendar })
          })
          return schedule
        })
      }
    })
  }

  constructor(data) {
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

  get uuid() { return this.data_.uuid }

  get name() { return this.data_.name }

  get calendars() { return this.data_.calendars }

  record() {
    const multi = db.multi()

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

  create() {
    return new Promise((resolve, reject) => {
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
    }).then(() => {
      return this.record()
    })
  }

  delete() {
    const multi = db.multi()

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
