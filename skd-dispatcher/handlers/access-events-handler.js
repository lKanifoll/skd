const path = require('path')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const DateTime = require('luxon').DateTime
const AbstractHandler = require(path.join(__dirname, './abstract-handler'))

const log = intel.getLogger('DISPATCHER.EVENT.ACCESS')
const journalDb = redis.createClient(config.redis_journal)
const mainDb = redis.createClient(config.redis_main)

journalDb.on('error', err => { log.error(`Journal db error: ${err}`) })
mainDb.on('error', err => { log.error(`Main db error: ${err}`) })

class AccessEventsHandler extends AbstractHandler {
  constructor() {
    super(arguments)
  }

  getSchedule(uuid) {
    const multi = mainDb.multi()
    const date = DateTime.local()
    multi.hget(`schedule:calendar:${date.year}:${uuid}`, `${date.day}.${date.month}`, err => {
      if (err) { reject(new Error(`Error getting shcedule ${uuid} calendar: ${err}`)) }
    })
    multi.lrange(`schedule:int:${uuid}`, 0, -1, err => {
      if (err) { log.error(`Error getting schedule ${uuid} intervals ${err}`) }
    })
    return new Promise((resolve, reject) => {
      // multi.exec()
    })
  }

  async checkAccess(userUuid, apUuid) {
    const profileUuid = await new Promise((resolve, reject) => {
      mainDb.hget(`token:${userUuid}`, 'access_profile', (err, res) => {
        if (err) { reject(new Error(`Error getting user ${userUuid} profile: ${err}`)) }
        else { resolve(res) }
      })
    })

    if (!profileUuid) {
      log.warning(`No access profile for user ${userUuid}`)
      return false
    }

    const profilePoints = await new Promise((resolve, reject) => {
      mainDb.hgetall(`access_profile_points:${profileUuid}`, (err, res) => {
        if (err) { reject(new Error(`Error getting profile ${profileUuid} access points: ${err}`)) }
        else { resolve(res) }
      })
    })

    if (!profilePoints) {
      log.warning(`No access points in profile ${profileUuid}`)
      return false
    }

    const scheduleUuid = profilePoints[apUuid]
    if (!scheduleUuid) {
      return false
    }

    const schedule = await getSchedule(scheduleUuid)
  }

  async handleEvent(event) {
    log.debug(`Processing access request event for ${event.user} through ${event.access_point}`)

  }
}

module.exports = AccessEventsHandler
