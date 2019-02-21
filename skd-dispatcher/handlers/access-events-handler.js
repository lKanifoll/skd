const path = require('path')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const DateTime = require('luxon').DateTime
const AbstractHandler = require(path.join(__dirname, './abstract-handler'))
const genUuid = require('uuid/v1')

const log = intel.getLogger('DISPATCHER.EVENT.ACCESS')
const journalDb = redis.createClient(config.redis_journal)
const mainDb = redis.createClient(config.redis_main)
const commandsTopic = '/' + config.serial + config.access_commands_topic

journalDb.on('error', err => { log.error(`Journal db error: ${err}`) })
mainDb.on('error', err => { log.error(`Main db error: ${err}`) })

class AccessEventsHandler extends AbstractHandler {
  constructor(mqttClient) {
    super(arguments)
    this.mqttClient_ = mqttClient
  }

  checkInSchedule(uuid) {
    const multi = mainDb.multi()
    const now = DateTime.local()
    multi.hget(`schedule:calendar:${now.year}:${uuid}`, `${now.day}.${now.month}`, err => {
      if (err) { reject(new Error(`Error getting shcedule ${uuid} calendar: ${err}`)) }
    })
    multi.lrange(`schedule:int:${uuid}`, 0, -1, err => {
      if (err) { log.error(`Error getting schedule ${uuid} intervals ${err}`) }
    })
    return new Promise((resolve, reject) => {
      multi.exec((err, results) => {
        if (err) {
          reject(new Error(`Error getting schedule ${uuid} data: ${err}`))
          return
        }

        for (let res of results) {
          if (res instanceof redis.RedisError) {
            reject(new Error(`Error getting schedule ${uuid} data: ${res}`))
          }
        }

        // if today is a workking day - check time intervals
        let hasAccess = false
        if (results[0] === '1' && results[1]) {
          // no intervals means all day long
          const intervals = results[1]
          if (intervals.length === 0) { hasAccess = true }

          // Check now is in permitted interval
          for (let idx = 0; idx < intervals.length; idx += 2) {
            const from = DateTime.fromFormat(intervals[idx], 'h:ss')
            const to = DateTime.fromFormat(intervals[idx+1], 'h:ss')
            if (!to.isValid || !from.isValid) { continue }

            if (from <= now && now <= to) {
              hasAccess = true
              break
            }
          }
        }

        resolve(hasAccess)
      })
    })
  }

  async checkHasAccess(userUuid, apUuid, timestamp, terra) {
    // Deny access if event is too late
    if (new Date().getTime() - timestamp > 3000) {
      return false
    }

    log.verbose(`Getting user ${userUuid} access profile`)
    const [profileUuid, userTerra] = await new Promise((resolve, reject) => {
      mainDb.hmget(`token:${userUuid}`, 'access_profile', 'terra', (err, res) => {
        if (err) { reject(new Error(`Error getting user ${userUuid} profile: ${err}`)) }
        else { resolve(res) }
      })
    })

    if (!profileUuid) {
      log.warn(`No access profile for user ${userUuid}`)
      return false
    }

    log.verbose(`Checking user terra ${userTerra}`)
    if (userTerra && userTerra === terra) {
      log.warn(`Anti passback rule activated for user ${userUuid} through ${apUuid} to ${terra}!`)
      return false
    }

    log.verbose(`Getting access profile ${profileUuid} access points`)
    const profilePoints = await new Promise((resolve, reject) => {
      mainDb.hgetall(`access_profile_points:${profileUuid}`, (err, res) => {
        if (err) { reject(new Error(`Error getting profile ${profileUuid} access points: ${err}`)) }
        else { resolve(res) }
      })
    })

    if (!profilePoints) {
      log.warn(`No access points in profile ${profileUuid}`)
      return false
    }

    const scheduleUuid = profilePoints[apUuid]
    if (!scheduleUuid) {
      return false
    }

    log.verbose(`Checking schedule ${scheduleUuid} permission`)
    return this.checkInSchedule(scheduleUuid)
  }

  recordEvent(event) {
    event.uuid = genUuid()
    const multi = journalDb.multi()

    multi.hmset(`access_event:${event.uuid}`, event, err => {
      if (err) { log.error(`Error recording journal event data: ${err}`) }
    })
    multi.zadd(`access`, parseInt(event.timestamp), event.uuid, err => {
      if (err) { log.error(`Error adding access event to search list: ${err}`) }
    })

    delete event.uuid
    return new Promise(resolve => {
      multi.exec((err, results) => {
        if (err) {
          log.error(`Error recording access event ${JSON.stringify(event)} to journal: ${err}`)
          resolve()
          return
        }

        for (let res of results) {
          if (res instanceof redis.RedisError) {
            log.error(`Error recording access event ${JSON.stringify(event)} to journal: ${res}`)
          }
        }

        resolve()
      })
    })
  }

  setUserTerra(uuid, terra) {
    return new Promise((resolve, reject) => {
      mainDb.hset(`token:${uuid}`, 'terra', terra, err => {
        if (err) { reject(new Error(`Error setting user ${uuid} current territory: ${err}`)) }
        else { resolve() }
      })
    })
  }

  async handleEvent(event) {
    if (!event.user_uuid || !event.access_point_uuid || !event.timestamp) {
      log.error(`Invalid access event: ${JSON.stringify(event)}`)
      return
    }

    await this.recordEvent(event)

    const reply = {
      req_id: event.req_id,
      user_uuid: event.user_uuid,
      user_name: event.user_name,
      card_code: event.card_code,
      from: event.from,
      to: event.to,
      access_point_uuid: event.access_point_uuid,
      access_point_name: event.access_point_name,
    }

    log.debug(`Processing access request event for ${event.user_uuid} (${event.user_name}) through ${event.access_point_uuid} (${event.access_point_name})`)
    try {
      if (await this.checkHasAccess(event.user_uuid, event.access_point_uuid, event.timestamp, event.to)) {
        reply.type = 'ACCESS GRANTED'
        reply.category = 'ALLOWED'
        reply.reason = `Достаточные права доступа`
        await this.setUserTerra(event.user_uuid, event.to)
      } else {
        reply.type = 'ACCESS DENIED'
        reply.category = 'FORBIDDEN'
        reply.reason = `Недостаточные права доступа`
      }
    } catch (err) {
      log.error(`Error checking user ${event.user_uuid} access through ${event.access_point_uuid}: ${err}`)
      reply.type = 'ACCESS DENIED'
      reply.category = 'FORBIDDEN'
      reply.reason = `Ошибка при проверке прав доступа`
    }
    reply.timestamp = new Date().getTime()

    const message = JSON.stringify(reply)
    log.info(`Sending ${reply.type} for ${event.user_uuid} through ${event.access_point_uuid}`)
    log.debug(`Sending access command: ${message}`)
    this.mqttClient_.publish(commandsTopic, message, { qos: 2 }, err => {
      if (err) { log.error(`Error sending access command (${message}): ${err}`) }
    })

    await this.recordEvent(reply)
  }
}

module.exports = AccessEventsHandler
