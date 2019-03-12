const path = require('path')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const DateTime = require('luxon').DateTime
const AbstractHandler = require(path.join(__dirname, './abstract-handler'))

const commandsTopic = '/' + config.serial + config.access_commands_topic

class AccessEventsHandler extends AbstractHandler {
  constructor(mqttClient) {
    super(intel.getLogger('DISPATCHER.EVENT.ACCESS'))
    this.mqttClient_ = mqttClient
    this.mainDb_ = redis.createClient(config.redis_main)

    this.mainDb_.on('error', err => { this.log_.error(`Main db error: ${err}`) })
  }

  get TYPE() { return 'access' }

  checkInSchedule(uuid) {
    const multi = this.mainDb_.multi()
    const now = DateTime.local()
    multi.hget(`schedule:calendar:${now.year}:${uuid}`, `${now.day}.${now.month}`, err => {
      if (err) { this.log_.error(`Error getting schedule ${uuid} calendar: ${err}`) }
    })
    multi.lrange(`schedule:int:${uuid}`, 0, -1, err => {
      if (err) { this.log_.error(`Error getting schedule ${uuid} intervals ${err}`) }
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

        // if today is a working day - check time intervals
        let hasAccess = false
        if (results[0] === '1' && results[1]) {
          // no intervals means all day long
          const intervals = results[1]
          if (intervals.length === 0) { hasAccess = true }

          // Check now is in permitted interval
          for (let idx = 0; idx < intervals.length; idx += 2) {
            const from = DateTime.fromFormat(intervals[idx], 'h:ss')
            const to = DateTime.fromFormat(intervals[idx+1], 'h:ss')
            this.log_.verbose(`Checking time ${now.toLocaleString()} is in interval ${from.toLocaleString()}, ${to.toLocaleString()}`)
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

  async checkHasAccess(userUuid, cardCode, apUuid, timestamp, terra) {
    // Deny access if event is too late
    if (new Date().getTime() - timestamp > 3000) {
      return { access: false, reason: 'REQUEST TIMEOUT' }
    }

    // Check if card exists
    if (!userUuid) {
      const exists = await new Promise((resolve, reject) => {
        this.mainDb_.exists(`card:${cardCode}`, (err, res) => {
          if (err) { reject(new Error(`Error checking card ${cardCode} for existance: ${err}`)) }
          else { resolve(res === 1) }
        })
      })

      if (exists) {
        return { access: false, reason: 'NO CARD USER' }
      } else {
        return { access: false, reason: 'UNKNOWN CARD' }
      }
    }

    this.log_.verbose(`Getting user ${userUuid} access permissions`)
    const [profileUuid, userTerra, accessPoint] = await new Promise((resolve, reject) => {
      this.mainDb_.hmget(`token:${userUuid}`, 'access_profile', 'terra', 'access_point', (err, res) => {
        if (err) { reject(new Error(`Error getting user ${userUuid} profile: ${err}`)) }
        else { resolve(res) }
      })
    })

    if (accessPoint && accessPoint === apUuid) {
      this.log_.info(`Access by private access point ${apUuid}`)
      return { access: true, reason: 'ACCESS POINT' }
    }

    if (!profileUuid) {
      this.log_.warn(`No access profile for user ${userUuid}`)
      return { access: false, reason: 'NO PROFILE' }
    }

    this.log_.verbose(`Checking user terra ${userTerra}`)
    if (userTerra && userTerra === terra) {
      this.log_.warn(`Anti passback rule activated for user ${userUuid} through ${apUuid} to ${terra}!`)
      return { access: false, reason: 'APB' }
    }

    this.log_.verbose(`Getting access profile ${profileUuid} access points`)
    const profilePoints = await new Promise((resolve, reject) => {
      this.mainDb_.hgetall(`access_profile_points:${profileUuid}`, (err, res) => {
        if (err) { reject(new Error(`Error getting profile ${profileUuid} access points: ${err}`)) }
        else { resolve(res) }
      })
    })

    if (!profilePoints) {
      this.log_.warn(`No access points in profile ${profileUuid}`)
      return { access: false, reason: 'NOT IN PROFILE' }
    }

    const scheduleUuid = profilePoints[apUuid]
    if (!scheduleUuid) {
      return { access: false, reason: 'NO SCHEDULE' }
    }

    this.log_.verbose(`Checking schedule ${scheduleUuid} permission`)
    const inSchedule = await this.checkInSchedule(scheduleUuid)
    if (!inSchedule) {
      return { access: false, reason: 'NOT IN SCHEDULE' }
    }

    return { access: true, reason: 'ACCESS PROFILE' }
  }

  setUserTerra(uuid, terra) {
    return new Promise((resolve, reject) => {
      this.replica_.hset(`token:${uuid}`, 'terra', terra, err => {
        if (err) { reject(new Error(`Error setting user ${uuid} current territory: ${err}`)) }
        else { resolve() }
      })
    })
  }

  async handleEvent(event) {
    if (!event.access_point_uuid || !event.timestamp) {
      this.log_.error(`Invalid access event: ${JSON.stringify(event)}`)
      return
    }

    this.recordEvent(event)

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

    this.log_.debug(`Processing access request event for ${event.user_uuid} (${event.user_name}) through ${event.access_point_uuid} (${event.access_point_name})`)
    try {
      const ret = await this.checkHasAccess(event.user_uuid, event.card_code, event.access_point_uuid, event.timestamp, event.to)
      if (ret.access) {
        reply.type = 'ALLOWED'
        reply.reason = ret.reason
        await this.setUserTerra(event.user_uuid, event.to)
      } else {
        reply.type = 'FORBIDDEN'
        reply.reason = ret.reason
      }
    } catch (err) {
      this.log_.error(`Error checking user ${event.user_uuid} access through ${event.access_point_uuid}: ${err}`)
      reply.reason = 'ERROR'
      reply.type = 'FORBIDDEN'
    }
    reply.timestamp = new Date().getTime()

    const message = JSON.stringify(reply)
    this.log_.info(`Sending ${reply.type} for ${event.user_uuid} through ${event.access_point_uuid}`)
    this.log_.debug(`Sending access command: ${message}`)
    this.mqttClient_.publish(commandsTopic, message, { qos: 2 }, err => {
      if (err) { this.log_.error(`Error sending access command (${message}): ${err}`) }
    })

    this.recordEvent(reply)
  }
}

module.exports = AccessEventsHandler
