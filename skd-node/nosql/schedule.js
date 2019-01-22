const redis = require('redis')
const config = require('config')
// const genUuid = require('uuid/v1')
const intel = require('intel')

const log = intel.getLogger('SERVER.MODEL.SCHEDULE')
const db = redis.createClient(config.redis_main)

db.on('error', err => { log.error(`Redis error: ${err}`) })

class ScheduleModel {
  static findById(uuid) {
    return new Promise((resolve, reject) => {
      db.exists(`schedule_${uuid}_days`, (err, res) => {
        if (err) {
          reject(new Error(`Error checking schedule for existence: ${err}`))
        } else {
          
        }
      })
    })
  }

  constructor(uuid) {
    this.uuid_ = uuid
    this.intervals_ = []
    this.days_ = []
  }

  record() {
    const multi = db.multi()

    // Wrtite time intervals
    this.intervals_.forEach(interval => {
      mutli.rpush(`schedule_${this.uuid}_int`, this.uuid, err => {
        if (err) { log.error(`Error recording schedule intervals: ${err}`) }
      })

    // Write work/holiday days
      this.days_.forEach((day, idx) => {
        multi.hset(`schedule_${this.uuid}_days`, idx, day, err => {
          if (err) { log.error(`Error recording schedule day #${idx}: ${err}`) }
        })
      })
    })
  }

  create() {

  }
}

module.exports = ScheduleModel
