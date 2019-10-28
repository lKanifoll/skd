const path = require('path')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const DateTime = require('luxon').DateTime
const EventsHandlerImpl = require(path.join(__dirname, './events-handler-impl'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))

const commandsTopic = '/' + config.serial + config.access_commands_topic

class AccessEventsHandler extends EventsHandlerImpl {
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
    let dayType = '0'
    const intervals = {
      '0': [],
      '1': [],
      '2': [],
      '3': []
    }
    multi.hget(`schedule:calendar:${now.year}:${uuid}`, `${now.day}.${now.month}`, (err, res) => {
      if (err) { this.log_.error(`Error getting schedule ${uuid} calendar: ${err}`); return }
      dayType = res
    })
    for (let i = 0; i < 4; ++i) {
      multi.lrange(`schedule:int:${i}:${uuid}`, 0, -1, (err, res) => {
        if (err) { this.log_.error(`Error getting schedule ${uuid} intervals for daytype ${i}: ${err}`); return }
        const type = i.toString()
        for (let j = 0; j < res.length; j += 2) {
          intervals[type].push({ from: res[j], to: res[j+1] })
        }
      })
    }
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

        let hasAccess = false
        const ints = intervals[dayType]

        // Check now is in permitted interval
        for (let int of ints) {
          const from = DateTime.fromFormat(int.from, 'h:ss')
          const to = DateTime.fromFormat(int.to, 'h:ss')
          if (!to.isValid || !from.isValid) { continue }

          if (from <= now && now <= to) {
            hasAccess = true
            break
          }
        }

        resolve(hasAccess)
      })
    })
  }

  async checkHasAccess(userUuid, cardCode, cardPriv, apUuid, timestamp, from, to) {
    // Deny access if event is too late
    if (Date.now() - timestamp > 3000) {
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

    // Check if card not expired
    const expire = await new Promise((resolve, reject) => {
      this.mainDb_.hget(`card:${cardCode}`, 'expire', (err, res) => {
        if (err) { reject(new Error(`Error getting card ${cardCode} expiration time: ${err}`)) }
        else { resolve(parseInt(res || 0, 10)) }
      })
    })
    if (expire < Date.now()) { return { access: false, reason: 'CARD EXPIRED' } }

    this.log_.verbose(`Getting user ${userUuid} access permissions`)
    const [profileUuid, personalAccessPoint] = await new Promise((resolve, reject) => {
      this.mainDb_.hmget(`token:${userUuid}`, 'access_profile', 'access_point', (err, res) => {
        if (err) { reject(new Error(`Error getting user ${userUuid} profile: ${err}`)) }
        else { resolve(res) }
      })
    })

    this.log_.verbose(`Getting user terra and pass timestamp`)
    const [userTerra, tsStr] = await new Promise((resolve, reject) => {
      this.mainDb_.hmget(`token:${userUuid}:apb`, 'terra', 'ts', (err, res) => {
        if (err) { reject(new Error(`Error getting user ${userUuid} terra: ${err}`)) }
        else { resolve(res) }
      })
    })
    let userTs = parseInt(tsStr, 10)
    if (Number.isNaN(userTs)) { userTs = 0 }

    if (personalAccessPoint && personalAccessPoint === apUuid) {
      this.log_.info(`Access by private access point ${apUuid}`)
      return { access: true, reason: 'ACCESS POINT' }
    }

    if (!profileUuid) {
      this.log_.warn(`No access profile for user ${userUuid}`)
      return { access: false, reason: 'NO PROFILE' }
    }

    const accessPoint = await new Promise((resolve, reject) => {
      this.mainDb_.hgetall(`access_point:${apUuid}`, (err, res) => {
        if (err) { reject(new Error(`Error getting access point data: ${err}`)) }
        else { resolve(res) }
      })
    })

    // Checking card has privilege to pass this access point
    if (cardPriv < accessPoint.privilege) {
      this.log_.warn(`Card ${cardCode} privilege (${cardPriv}) lower than access point ${apUuid} privilege (${accessPoint.privilege})`)
      return { access: false, reason: 'LOW CARD PRIVILEGE' }
    }

    this.log_.verbose(`Checking user terra ${userTerra} and ts ${userTs} for APB`)
    if (userTerra && (Date.now() - userTs < 1800000) && (accessPoint.side_a_apb || accessPoint.side_b_apb)) {
      // APB on side A
      if (from == accessPoint.side_a_terra && accessPoint.side_a_apb) {
        if (userTerra !== from || (to && userTerra === to && from !== to)) {
          this.log_.warn(`Anti passback rule activated for user ${userUuid} through ${apUuid} to ${to}!`)
          return { access: false, reason: 'APB' }
        }
      // APB on side B
      } else if (from === accessPoint.side_b_terra && accessPoint.side_b_apb) {
        if (userTerra !== from || (to && userTerra === to && from !== to)) {
          this.log_.warn(`Anti passback rule activated for user ${userUuid} through ${apUuid} to ${to}!`)
          return { access: false, reason: 'APB' }
        }
      }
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
      return { access: true, reason: 'ACCESS PROFILE' }
    }

    this.log_.verbose(`Checking schedule ${scheduleUuid} permission`)
    const inSchedule = await this.checkInSchedule(scheduleUuid)
    if (!inSchedule) {
      return { access: false, reason: 'NOT IN SCHEDULE' }
    }

    return { access: true, reason: 'ACCESS PROFILE' }
  }

  setUserTerra(uuid, terra, timestamp) {
    return new Promise((resolve, reject) => {
      this.mainDb_.hmset(`token:${uuid}:apb`, 'terra', terra, 'ts', timestamp, err => {
        if (err) { reject(new Error(`Error setting user ${uuid} current territory: ${err}`)) }
        else { resolve() }
      })
    })
  }

  onReplica(event) {
    // Update user APB data
    if (event.type === 'ALLOWED') {
      const sha = LuaLoader.getScriptSha('apb-merge.lua')
      if (sha) {
        this.mainDb_.evalsha(sha, 1, event.user_uuid, event.to, event.timestamp, err => {
          if (err) { this.log_.error(`Error merging user terra: ${err}`) }
        })
      } else {
        log.error(`Error merging APB data: 'apb-merge.lua' script not loaded`)
      }
    }
    super.onReplica(event)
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
      card_privilege: event.card_privilege,
      from: event.from,
      to: event.to,
      access_point_uuid: event.access_point_uuid,
      access_point_name: event.access_point_name,
      access_point_privilege: event.access_point_privilege
    }

    this.log_.debug(`Processing access request event for ${event.user_uuid} (${event.user_name}) through ${event.access_point_uuid} (${event.access_point_name})`)
    const eventTs = Date.now()
    try {
      const ret = await this.checkHasAccess(event.user_uuid,
                                            event.card_code,
                                            event.card_privilege,
                                            event.access_point_uuid,
                                            event.timestamp,
                                            event.from,
                                            event.to)
      if (ret.access) {
        reply.type = 'ALLOWED'
        reply.reason = ret.reason
        await this.setUserTerra(event.user_uuid, event.to, eventTs)
      } else {
        reply.type = 'FORBIDDEN'
        reply.reason = ret.reason
      }
    } catch (err) {
      this.log_.error(`Error checking user ${event.user_uuid} access through ${event.access_point_uuid}: ${err}`)
      reply.reason = 'ERROR'
      reply.type = 'FORBIDDEN'
    }
    reply.timestamp = eventTs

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
