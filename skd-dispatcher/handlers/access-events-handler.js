const path = require('path')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const { DateTime, FixedOffsetZone } = require('luxon')
const EventsHandlerImpl = require(path.join(__dirname, './events-handler-impl'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const genUuid = require("uuid/v1")

const commandsTopic = '/' + config.serial + config.access_commands_topic
const eventsTopic = '/' + config.serial + config.access_events_topic
const extHookReqTopic = '/' + config.serial + config.ext_hook_req_topic

const FROM_BOOLEAN_TO_ENUM_MAP = { '0': 'NEVER' , '1': 'NOT_ENOUGH_PRIVILEGE'}

/**
 * @class AccessEventsHandler implements handler for access events
 * @extends EventsHandlerImpl
 * @alias AccessEventsHandler
 */
class AccessEventsHandler extends EventsHandlerImpl {

  /**
   * @typedef AccessEventsHandler.AccessCheckResult
   * @type {object}
   * @property {boolean} access - access allowed or not
   * @property {string} reason - access check result reason
   */

  /**
   * Create new instance of AccessEventsHandler
   * @param {object} mqttClient - mqtt client
   */
  constructor(mqttClient) {
    super(intel.getLogger('DISPATCHER.EVENT.ACCESS'))
    this.mqttClient_ = mqttClient
    this.mainDb_ = redis.createClient(config.redis_main)

    this.mainDb_.on('error', err => {
      this.log_.error(`Main db error: ${err}`)
    })
    this.apCtx_ = {}

    this.hookCtx_ = {}

    this.pointsMultiFactorStorage_ = {}
  }

  /** @type {string} */
  get TYPE() {
    return 'access'
  }

  readAccessPoint(uuid) {
    return new Promise((resolve, reject) => {
      this.mainDb_.hgetall(`access_point:${uuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error getting access point data: ${err}`))
        } else {
          if (res) {
            res.privilege = Number.parseInt(res.privilege, 10)
            if (Number.isNaN(res.privilege)) {
              res.privilege = 0
            }
            res.access_multiplicity = res.access_multiplicity ? Number.parseInt(res.access_multiplicity, 10) : 1
            if (Number.isNaN(res.access_multiplicity) || res.access_multiplicity < 1) {
              res.access_multiplicity = 1
            }
            res.pin_code_additional_privilege = Number.parseInt(res.pin_code_additional_privilege, 10)
            if (Number.isNaN(res.pin_code_additional_privilege) || res.pin_code_additional_privilege < 0) {
              res.pin_code_additional_privilege = 0
            }
            if(FROM_BOOLEAN_TO_ENUM_MAP[res.external_access_confirmation] ) {
              res.external_access_confirmation = FROM_BOOLEAN_TO_ENUM_MAP[res.external_access_confirmation]
            }
            if(FROM_BOOLEAN_TO_ENUM_MAP[res.low_privilege_access_confirmation] ) {
              res.low_privilege_access_confirmation = FROM_BOOLEAN_TO_ENUM_MAP[res.low_privilege_access_confirmation]
            }
          }
          resolve(res)
        }
      })
    })
  }

  readUserData(uuid, type) {
    const ret = { name: '', terra: '' }

    if (!uuid) {
      return ret
    }

    // Get user full name
    this.log_.verbose(`Getting user ${uuid} full name and terra`)

    return new Promise((resolve, reject) => {
      const multi = this.mainDb_.multi()
      multi.hmget(`${type}:${uuid}`, 'surname', 'name', 'second_name', (err, res) => {
        if (err) {
          this.log_.error(`Error getting user ${uuid} full name: ${err}`)
        } else {
          ret.name = `${res[0]} ${res[1]} ${res[2]}`
        }
      })
      multi.hget(`token:${uuid}:apb`, 'terra', (err, res) => {
        if (err) {
          this.log_.error(`Error getting user terra: ${err}`)
        } else {
          ret.terra = res || ''
        }
      })

      multi.exec(err => {
        if (err) {
          reject(new Error(`Error getting user data: ${err}`))
        } else {
          resolve(ret)
        }
      })
    })
  }

  /**
   * Get card owner
   * @param  {string}  code - card code
   * @return {Promise<object>}      user data
   */
  async getCardUser(code) {
    // Get card data
    let ret = { uuid: '', name: '', privilege: 0, type: 'staff', format: 'card' }
    await new Promise((resolve, reject) => {
      this.mainDb_.hmget(`card:${code}`, 'user_uuid', 'privilege', 'format', 'user_type',  (err, res) => {
        if (err) {
          reject(new Error(`Error getting card data from redis: ${err}`))
        } else {
          const user_uuid = res[0] || ''
          const user_type = res[3] || 'staff'
          ret.uuid = user_uuid
          ret.type = user_type
          ret.format = res[2] || 'card'
          ret.privilege = res[1] || 0
          ret.privilege = Number.parseInt(ret.privilege, 10)
          resolve()
        }
      })
    })

    ret = { ...ret, ...await this.readUserData(ret.uuid, ret.type) }

    return ret
  }

  /**
   * Check card existence
   * @param  {string} cardCode - card code
   * @return {Promise<boolean>}      yes or no
   */
  async isCardExists(cardCode) {
    return new Promise((resolve, reject) => {
      this.mainDb_.exists(`card:${cardCode}`, (err, res) => {
        if (err) {
          reject(new Error(`Error checking card ${cardCode} for existence: ${err}`))
        } else {
          resolve(res === 1)
        }
      })
    })
  }

  /**
   * Check that access is in schedule
   * @param  {string} uuid - schedule UUID
   * @return {Promise<boolean>}      yes or no
   */
  async checkInSchedule(uuid) {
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

        for (let res of results) {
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
    for (let int of ints) {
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
   * Check if user have temporary access through access point
   * @param  {string}  user        - UUID
   * @param  {string}  accessPoint - UUID
   * @return {Promise<boolean>}             yes or no
   */
  async checkTmpAccess(user, accessPoint) {
    this.log_.verbose(`Checking tmp access of ${user} through ${accessPoint}`)

    const zone = FixedOffsetZone.instance(process.env.TZ_OFFSET)
    const dt = DateTime.local().setZone(zone)
    const date = dt.toFormat('dd.MM.yyyy')

    const access = await new Promise((resolve, reject) => {
      this.mainDb_.lrange('tmp_access_by_user_and_date:' + user + ':' + date, 0, -1, (err, res) => {
        if (err) {
          reject(new Error(`Error getting temporary access for user ${user} and date ${date}: ${err}`))
        } else {
          resolve(res || [])
        }
      })
    })

    for (const id of access) {
      const data = await new Promise((resolve, reject) => {
        this.mainDb_.hgetall('tmp_access:' + id, (err, res) => {
          if (err) {
            reject(new Error(`Error reading temporary access ${id}: ${err}`))
          } else {
            resolve(res)
          }
        })
      })

      data.points = await new Promise((resolve, reject) => {
        this.mainDb_.lrange('tmp_access:' + id + ':points', 0, -1, (err, res) => {
          if (err) {
            reject(new Error(`Error reading temporary access ${id} points: ${err}`))
          } else resolve(res || [])
        })
      })

      if (data.points.some(point => point === accessPoint)) {
        const from = DateTime.fromFormat(data.interval_from, 'h:mm', { zone })
        const to = DateTime.fromFormat(data.interval_to, 'h:mm', { zone })
        // Для случая, когда конец разового доступа = 23:59 - сравниваем с 23:59:59 для доступа до конца дня.
        const isEndOfDay = data.interval_to === '23:59' && dt <= DateTime.fromFormat('23:59:59', 'h:mm:ss')

        if (from.isValid && to.isValid && dt >= from && ( dt <= to || isEndOfDay )) {
          return true
        }
      }
    }
    return false
  }

  async checkHasAccessForMultiFactor(event, accessPoint) {
    if (!this.pointsMultiFactorStorage_[accessPoint.uuid]) {
      this.pointsMultiFactorStorage_[accessPoint.uuid] = {}
    }
    if (this.pointsMultiFactorStorage_[accessPoint.uuid].user_uuid) {
      if (this.pointsMultiFactorStorage_[accessPoint.uuid].user_uuid !== event.user_uuid) {
        // Access point pin
        if (event.user_uuid === "" && event.pin === "ACCEPTED") {
          return { access: true, reason: 'PIN CODE' }
        }
        // Different user
        return { access: false, reason: 'DIFFERENT USER' }
      }
    } else {
      this.pointsMultiFactorStorage_[accessPoint.uuid].user_uuid = event.user_uuid
    }
    // TODO: нужно распилить на отдельные утилитки и убрать копипасту
    let privileges = 0

    if (!event.user_uuid && event.card_code) {
      const exists = await this.isCardExists(event.card_code)
      if (exists) {
        return { access: false, reason: 'NO CARD USER' }
      } else {
        return { access: false, reason: 'UNKNOWN CARD' }
      }
    }

    const [profileUuid, personalAccessPoint] = await new Promise((resolve, reject) => {
      this.mainDb_.hmget(`token:${event.user_uuid}`, 'access_profile', 'access_point', (err, res) => {
        if (err) {
          reject(new Error(`Error getting user ${event.user_uuid} profile: ${err}`))
        } else {
          resolve(res)
        }
      })
    })

    const [userTerra, tsStr] = await new Promise((resolve, reject) => {
      this.mainDb_.hmget(`token:${event.user_uuid}:apb`, 'terra', 'ts', (err, res) => {
        if (err) {
          reject(new Error(`Error getting user ${event.user_uuid} terra: ${err}`))
        } else {
          resolve(res)
        }
      })
    })

    let userTs = Number.parseInt(tsStr, 10)
    if (Number.isNaN(userTs)) {
      userTs = 0
    }

    if (personalAccessPoint && personalAccessPoint === event.access_point_uuid) {
      this.log_.info(`Access by private access point ${event.access_point_uuid}`)
      return { access: true, reason: 'ACCESS POINT' }
    }

    const profilePoints = await new Promise((resolve, reject) => {
      this.mainDb_.hgetall(`access_profile_points:${profileUuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error getting profile ${profileUuid} access points: ${err}`))
        } else {
          resolve(res)
        }
      })
    })

    let hasTmpAccess = false
    let tmpAccessCached = false
    if (!profileUuid) {
      this.log_.warn(`No access profile for user ${event.user_uuid}`)
      hasTmpAccess = await this.checkTmpAccess(event.user_uuid, event.access_point_uuid)
      tmpAccessCached = true
      if (!hasTmpAccess) {
        return { access: false, reason: 'NO PROFILE' }
      }
    }

    if (!profilePoints || !(event.access_point_uuid in profilePoints)) {
      this.log_.warn(`Access point ${event.access_point_uuid} (${event.access_point_name}) not in profile ${profileUuid}`)
      if (!tmpAccessCached) {
        hasTmpAccess = await this.checkTmpAccess(event.user_uuid, event.access_point_uuid)
        tmpAccessCached = true
      }
      if (!hasTmpAccess) {
        return { access: false, reason: 'NOT IN PROFILE' }
      }
    }

    if (profilePoints) {
      const scheduleUuid = profilePoints[event.access_point_uuid]
      if (scheduleUuid && !tmpAccessCached && !hasTmpAccess) {
        this.log_.verbose(`Checking schedule ${scheduleUuid} permission for user ${event.user_uuid}`)
        const inSchedule = await this.checkInSchedule(scheduleUuid)
        if (!inSchedule) {
          hasTmpAccess = await this.checkTmpAccess(event.user_uuid, event.access_point_uuid)
          if (!hasTmpAccess) {
            return { access: false, reason: 'NOT IN SCHEDULE' }
          }
        }
      }
    }

    const apbTimeout = accessPoint.apb_cancel_timeout ? Number.parseInt(accessPoint.apb_cancel_timeout, 10) * 60000 : 1800000
    if (userTerra && (Date.now() - userTs < apbTimeout) && (accessPoint.side_a_apb || accessPoint.side_b_apb)) {
      // APB on side A
      if (event.from === accessPoint.side_a_terra && accessPoint.side_a_apb) {
        if (userTerra !== event.from || (event.to && userTerra === event.to && event.from !== event.to)) {
          this.log_.warn(`Anti passback rule activated for user ${event.user_uuid} through ${event.access_point_uuid} to ${event.to}!`)
          return { access: false, reason: 'APB' }
        }
        // APB on side B
      } else if (event.from === accessPoint.side_b_terra && accessPoint.side_b_apb) {
        if (userTerra !== event.from || (event.to && userTerra === event.to && event.from !== event.to)) {
          this.log_.warn(`Anti passback rule activated for user ${event.user_uuid} through ${event.access_point_uuid} to ${event.to}!`)
          return { access: false, reason: 'APB' }
        }
      }
    }

    for (const factor of event.auth_factors) {
      switch (factor.type) {
        case 'CARD READ': {
          let card = factor.data
          const [expire, disposableCard, format, active_from, active_to] = await new Promise((resolve, reject) => {
            this.mainDb_.hmget(`card:${card}`, 'expire', 'disposable', 'format', 'active_from', 'active_to', (err, res) => {
              if (err) {
                reject(new Error(`Error getting card ${event.card_code} expiration time: ${err}`))
              } else {
                resolve([parseInt(res[0] || 0, 10), res[1] == '1', res[2],parseInt(res[3] || 0, 10), parseInt(res[4] || 0, 10)])
              }
            })
          })
          // Expired for old card without format
          if (!format && expire < Date.now() || format && Date.now() > active_to) {
            return { access: false, reason: 'CARD EXPIRED' }
          }
          if (format && Date.now() < active_from) {
            return { access: false, reason: 'NOT IN SCHEDULE' }
          }

          // Disposable not allowed
          const noA = accessPoint.disposable_forbidden_on_side_a === '1',
            noB = accessPoint.disposable_forbidden_on_side_b === '1'
          if (disposableCard && !event.from_card_box &&
            ((event.from_side === 'a' && noA) || (event.from_side === 'b' && noB) ||
              (accessPoint.type === 'single' && (noA || noB)))) {
            return { access: false, reason: 'DISPOSABLE CARDS FORBIDDEN' }
          }

          const cardUser = await this.getCardUser(card)
          privileges += cardUser.privilege
        }
          break
        case 'KEY PRESSED': {
          if (event.pin) {
            this.pointsMultiFactorStorage_[accessPoint.uuid].pinStatus = event.pin
          }
          // Access point pin code
          switch (this.pointsMultiFactorStorage_[accessPoint.uuid].pinStatus) {
            case 'ACCEPTED':
              privileges += accessPoint.pin_code_additional_privilege || 0
              break
            case 'REJECTED':
              return { access: false, reason: 'WRONG PIN CODE' }
            case 'AMBIGUOUS':
              return { access: false, reason: 'AMBIGUOUS IDENTIFIER' }
          }
        }
      }
      if (privileges >= event.access_point_privilege && !this.isCardConfirm(accessPoint, privileges) && !this.isButtonConfirm(accessPoint, privileges)) {
        return { access: true, reason: 'ACCESS PROFILE' }
      }
    }
    if (privileges < event.access_point_privilege && event.auth_factors_finaly) {
      return { access: false, reason: 'LOW CARD PRIVILEGE' }
    }
    return { skip: true }
  }

  // Очищаем все запросы на подтверждение для конкретной точки
  clearAccessPointHooksCtx(pointUuid) {
    Object.keys(this.hookCtx_).forEach(key =>{
      if(this.hookCtx_[key].request.access_point_uuid === pointUuid){
        delete this.hookCtx_[key]
      }
    })
  }

  /**
   * Check if user access allowed, sets detach card flag
   * @param  {AccessRequest} event - access event
   * @param  {Object} accessPoint
   * @return {AccessEventsHandler.AccessCheckResult}       access check result
   */
  async checkHasAccess(event, accessPoint) {
    if (event.identification_method === 'card_and_pin' && event.request_timeout) {
      return { access: false, reason: 'REQUEST TIMEOUT' }
    }

    if (!accessPoint) {
      return { access: false, reason: 'NO ACCESS POINT' }
    }

    // Deny access if event is too late
    if (Date.now() - event.timestamp > 3000) {
      return { access: false, reason: 'REQUEST TIMEOUT' }
    }

    if ('user_notify' in event) {
      if (
        event.user_notify === 'MANTRAP BUSY' ||
        event.user_notify === 'USER MISMATCH' ||
        event.user_notify === 'BY SECURITY'
      ) {
        this.clearAccessPointHooksCtx(event.access_point_uuid)
        return { access: false, reason: event.user_notify }
      }

      if (event.user_notify === 'REMOTE BUTTON PRESSED'|| event.user_notify === 'CONFIRM BUTTON PRESSED' ) {
        this.clearAccessPointHooksCtx(event.access_point_uuid)
        return { access: true, reason: event.user_notify }
      }
    }

    if (event.user_uuid) {
      const banned = !!await new Promise((resolve, reject) => {
        this.mainDb_.hget(`token:${event.user_uuid}`, 'banned', (err, res) => {
          if (err) {
            reject(new Error(`Error getting banned status: ${err}`))
          } else {
            resolve(res)
          }
        })
      })
      if (banned) {
        return { access: false, reason: 'BANNED' }
      }
    }

    // Check access point state
    switch (accessPoint.state) {
      case 'BLOCKED':
        return { access: false, reason: 'ACCESS POINT BLOCKED' }
      case 'BLOCKED_SIDE_A':
        if (accessPoint.type === 'single') {
          if (event.card_code) {
            return { access: false, reason: 'ACCESS POINT SIDE BLOCKED' }
          }
        } else {
          if (event.from_side === 'a') {
            return { access: false, reason: 'ACCESS POINT SIDE BLOCKED' }
          }
        }
        break
      case 'BLOCKED_SIDE_B':
        if (accessPoint.type === 'single') {
          if (event.reason === 'BUTTON PRESSED') {
            return { access: false, reason: 'ACCESS POINT SIDE BLOCKED' }
          }
        } else {
          if (event.from_side === 'b') {
            return { access: false, reason: 'ACCESS POINT SIDE BLOCKED' }
          }
        }
        break
      case 'GUARDED':
        return { access: false, reason: 'ACCESS POINT GUARDED' }
      case 'UNBLOCKED':
        return { access: true, reason: 'ACCESS POINT UNBLOCKED' }
      default:
        break
    }

    // Button pressed
    if (event.reason === 'BUTTON PRESSED' || event.reason === 'REMOTE BUTTON PRESSED' || event.reason === 'CONFIRM BUTTON PRESSED') {
      this.clearAccessPointHooksCtx(event.access_point_uuid)
      return { access: true, reason: event.reason }
    }

    // Multi factor authorization
    if (event.identification_method === 'multi_factor') {
      return await this.checkHasAccessForMultiFactor(event, accessPoint)
    }

    const checkCard = event.card_code
    if (!event.user_uuid) {
      if (checkCard) {
        // Check if card exists
        const exists = await this.isCardExists(event.card_code)
        if (exists) {
          return { access: false, reason: 'NO CARD USER' }
        } else {
          return { access: false, reason: 'UNKNOWN CARD' }
        }
      } else if (event.car_number) {
        return { access: false, reason: 'UNKNOWN CAR NUMBER' }
      } else {
        // Access point pin code
        switch (event.pin) {
          case 'ACCEPTED':
            return { access: true, reason: 'PIN CODE' }
          case 'REJECTED':
            return { access: false, reason: 'WRONG PIN CODE' }
          case 'DURESS':
            return { access: accessPoint.duress_access_forbidden !== '1', reason: 'DURESS PIN CODE' }
          case 'AMBIGUOUS':
            return { access: false, reason: 'AMBIGUOUS IDENTIFIER' }
        }
      }
    }

    // Check if card allowed
    if (checkCard) {
      const [expire, disposableCard, format, active_from, active_to] = await new Promise((resolve, reject) => {
        this.mainDb_.hmget(`card:${event.card_code}`, 'expire', 'disposable', 'format', 'active_from', 'active_to', (err, res) => {
          if (err) {
            reject(new Error(`Error getting card ${event.card_code} expiration time: ${err}`))
          } else {
            resolve([parseInt(res[0] || 0, 10), res[1] == '1', res[2],parseInt(res[3] || 0, 10), parseInt(res[4] || 0, 10)])
          }
        })
      })
      // Expired for old card without format
      if (!format && expire < Date.now() || format && Date.now() > active_to) {
        return { access: false, reason: 'CARD EXPIRED' }
      }
      if (format && Date.now() < active_from) {
        return { access: false, reason: 'NOT IN SCHEDULE' }
      }
      // Disposable not allowed
      const noA = accessPoint.disposable_forbidden_on_side_a === '1',
        noB = accessPoint.disposable_forbidden_on_side_b === '1'
      if (disposableCard && !event.from_card_box &&
        ((event.from_side === 'a' && noA) || (event.from_side === 'b' && noB) || (accessPoint.type === 'single' && (noA || noB)))) {
        return { access: false, reason: 'DISPOSABLE CARDS FORBIDDEN' }
      }

      const isOuterZone = event.to.split(':')[3] === 'Внешняя'

      // Take from user on card box or outer zone
      event.detach_card = disposableCard && (event.from_side === 'b' && (accessPoint.type === 'turnstile_with_card_box' || accessPoint.type === 'mantrap') || isOuterZone)
    }

    // Check pin code
    if (event.pin === 'AMBIGUOUS') {
      return { access: false, reason: 'AMBIGUOUS IDENTIFIER' }
    }

    if (event.pin === 'REJECTED') {
      // Bad pin code
      return { access: false, reason: 'WRONG PIN CODE' }
    }

    this.log_.verbose(`Getting user ${event.user_uuid} access permissions`)
    const [profileUuid, personalAccessPoint] = await new Promise((resolve, reject) => {
      this.mainDb_.hmget(`token:${event.user_uuid}`, 'access_profile', 'access_point', (err, res) => {
        if (err) {
          reject(new Error(`Error getting user ${event.user_uuid} profile: ${err}`))
        } else {
          resolve(res)
        }
      })
    })

    this.log_.verbose(`Getting user terra and pass timestamp`)
    const [userTerra, tsStr] = await new Promise((resolve, reject) => {
      this.mainDb_.hmget(`token:${event.user_uuid}:apb`, 'terra', 'ts', (err, res) => {
        if (err) {
          reject(new Error(`Error getting user ${event.user_uuid} terra: ${err}`))
        } else {
          resolve(res)
        }
      })
    })
    let userTs = Number.parseInt(tsStr, 10)
    if (Number.isNaN(userTs)) {
      userTs = 0
    }

    if (personalAccessPoint && personalAccessPoint === event.access_point_uuid) {
      this.log_.info(`Access by private access point ${event.access_point_uuid}`)
      return { access: true, reason: 'ACCESS POINT' }
    }

    let hasTmpAccess = false
    let tmpAccessCached = false
    if (!profileUuid) {
      this.log_.warn(`No access profile for user ${event.user_uuid}`)
      hasTmpAccess = await this.checkTmpAccess(event.user_uuid, event.access_point_uuid)
      tmpAccessCached = true
      if (!hasTmpAccess) {
        return { access: false, reason: 'NO PROFILE' }
      }
    }

    // Checking card has privilege to pass this access point
    if (checkCard || event.check_privelege) {
      event.card_privilege = Number.parseInt(event.card_privilege, 10)
      if (Number.isNaN(event.card_privilege)) {
        event.card_privilege = accessPoint.privilege - 1
      }

      let cardPrivilege = event.card_privilege
      if (event.pin) {
        cardPrivilege += accessPoint.pin_code_additional_privilege
      }

      const skipButtonConfirm = accessPoint.low_privilege_access_confirmation === 'ALWAYS' ||
        cardPrivilege < accessPoint.privilege && accessPoint.low_privilege_access_confirmation === 'NOT_ENOUGH_PRIVILEGE' ||
        cardPrivilege >= accessPoint.privilege && accessPoint.low_privilege_access_confirmation === 'ENOUGH_PRIVILEGE'

      // TODO: привести логику шлюза к единообразию с другими точками прохода
      if (skipButtonConfirm && accessPoint.type !== 'mantrap') {
        return { skip: true }
      }

      if (cardPrivilege < accessPoint.privilege
        && accessPoint.external_access_confirmation !== 'NOT_ENOUGH_PRIVILEGE' && accessPoint.external_access_confirmation !== 'ALWAYS'
        && accessPoint.access_with_card_confirmation !== 'NOT_ENOUGH_PRIVILEGE' && accessPoint.access_with_card_confirmation !== 'ALWAYS'
        && ((!accessPoint.low_privilege_access_confirmation || accessPoint.low_privilege_access_confirmation === 'NEVER' || accessPoint.low_privilege_access_confirmation === 'ENOUGH_PRIVILEGE'  || (accessPoint.low_privilege_access_confirmation === 'NOT_ENOUGH_PRIVILEGE' && !event.request_flag)))) {
        this.log_.warn(`Card ${event.card_code} privilege (${event.card_privilege}) + pin (${accessPoint.pin_code_additional_privilege}) lower than access point ${event.access_point_uuid} privilege (${accessPoint.privilege})`)
        return { access: false, reason: 'LOW CARD PRIVILEGE' }
      }
    }

    // Запрос в API без передачи номера карты
    if (event.reason === 'API REQUEST' && !checkCard) {
      if (event.card_privilege < event.access_point_privilege) {
        return { access: false, reason: 'LOW CARD PRIVILEGE' }
      }
    }

    // Check APB violation
    this.log_.verbose(`Checking user terra ${userTerra} and ts ${userTs} for APB`)
    const apbTimeout = accessPoint.apb_cancel_timeout ? Number.parseInt(accessPoint.apb_cancel_timeout, 10) * 60000 : 1800000
    if (userTerra && (Date.now() - userTs < apbTimeout) && (accessPoint.side_a_apb || accessPoint.side_b_apb)) {
      // APB on side A
      if (event.from === accessPoint.side_a_terra && accessPoint.side_a_apb) {
        if (userTerra !== event.from || (event.to && userTerra === event.to && event.from !== event.to)) {
          this.log_.warn(`Anti passback rule activated for user ${event.user_uuid} through ${event.access_point_uuid} to ${event.to}!`)
          return { access: false, reason: 'APB' }
        }
        // APB on side B
      } else if (event.from === accessPoint.side_b_terra && accessPoint.side_b_apb) {
        if (userTerra !== event.from || (event.to && userTerra === event.to && event.from !== event.to)) {
          this.log_.warn(`Anti passback rule activated for user ${event.user_uuid} through ${event.access_point_uuid} to ${event.to}!`)
          return { access: false, reason: 'APB' }
        }
      }
    }

    this.log_.verbose(`Getting access profile ${profileUuid} access points`)
    const profilePoints = await new Promise((resolve, reject) => {
      this.mainDb_.hgetall(`access_profile_points:${profileUuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error getting profile ${profileUuid} access points: ${err}`))
        } else {
          resolve(res)
        }
      })
    })

    if (!profilePoints || !(event.access_point_uuid in profilePoints)) {
      this.log_.warn(`Access point ${event.access_point_uuid} (${event.access_point_name}) not in profile ${profileUuid}`)
      if (!tmpAccessCached) {
        hasTmpAccess = await this.checkTmpAccess(event.user_uuid, event.access_point_uuid)
        tmpAccessCached = true
      }
      if (!hasTmpAccess) {
        return { access: false, reason: 'NOT IN PROFILE' }
      }
    }

    if (profilePoints) {
      const scheduleUuid = profilePoints[event.access_point_uuid]
      if (scheduleUuid && !tmpAccessCached && !hasTmpAccess) {
        this.log_.verbose(`Checking schedule ${scheduleUuid} permission for user ${event.user_uuid}`)
        const inSchedule = await this.checkInSchedule(scheduleUuid)
        if (!inSchedule) {
          hasTmpAccess = await this.checkTmpAccess(event.user_uuid, event.access_point_uuid)
          if (!hasTmpAccess) {
            return { access: false, reason: 'NOT IN SCHEDULE' }
          }
        }
      }
    }

    if (event.pin === 'DURESS') {
      return { access: accessPoint.duress_access_forbidden !== '1', reason: 'DURESS PIN CODE' }
    }

    return { access: true, reason: hasTmpAccess ? 'TEMPORARY ACCESS' : 'ACCESS PROFILE' }
  }

  /**
   * Set current user territory
   * @param {string} uuid      - user UUID
   * @param {string} terra     - user territory to set
   * @param {number} timestamp - access timestamp
   * @param {string} access_point_uuid - access point uuid
   */
  setUserTerra(uuid, terra, timestamp, access_point_uuid) {
    return new Promise((resolve, reject) => {
      this.mainDb_.hmset(`token:${uuid}:apb`, 'terra', terra, 'ts', timestamp, 'access_point_uuid', access_point_uuid, err => {
        if (err) {
          reject(new Error(`Error setting user ${uuid} current territory: ${err}`))
        } else {
          resolve()
        }
      })
    })
  }

   /**
   * Reset current user territory on executed event to outer zone
   * @param {string} uuid  - user UUID
   */
   resetUserTerra(uuid) {
    return new Promise((resolve, reject) => {
      this.mainDb_.del(`token:${uuid}:apb`, err => {
        if (err) {
          reject(new Error(`Error resetting user ${uuid} current territory: ${err}`))
        } else {
          resolve()
        }
      })
    })
  }

   /**
   * Read visitor access field
   * @param {string} uuid      - visitor UUID
   */
  readVisitorAccess(uuid){
    return new Promise((resolve, reject) => {
      this.mainDb_.hget(`visitor:${uuid}`, 'first_access', (err, res) => {
        if (err) {
          reject(new Error(`Error setting user ${uuid} current territory: ${err}`))
        } else {
          resolve(res)
        }
      })
    })
  }

   /**
   * Set visitor access fields
   * @param  {Object} event - event data
   * @param  {number} event.timestamp  - timestamp number
   * @param  {string} event.uuid - user uuid
   * @param  {string} event.to - event to
   * @param {boolean} haveFirstAccess - whether first access
   */
   setVisitorAccess(event, haveFirstAccess) {
    const { timestamp, user_uuid, to } = event
    const isOuterZone = to.split(':')[3] === 'Внешняя'
    const activeStatus = isOuterZone ? 'ACTIVE:OUTER' : 'ACTIVE:INNER'

    const args = haveFirstAccess ?
      [`visitor:${user_uuid}`, 'last_access', timestamp, 'status', activeStatus] :
      [`visitor:${user_uuid}`, 'last_access', timestamp, 'first_access', timestamp, 'status', activeStatus]
    return new Promise((resolve, reject) => {
      this.mainDb_.hmset( ...args, err => {
        if (err) {
          reject(new Error(`Error setting visitor ${user_uuid} current status: ${err}`))
        } else {
          resolve()
        }
      })
    })
  }

   /**
   * Update access index for visitor
   * @param {string} uuid      - visitor UUID
   * @param {'last_access' | 'first_access'} accessType - access type
   */
   async updateAccessIndex(uuid, accessType) {
      return new Promise((resolve, reject) => {
        const multi = this.mainDb_.multi()
        multi.zrem(`indexes:visitor:${accessType}`, `0:${accessType}:${uuid}`, err => {
          if (err) {
            this.log(new Error(`Error deleting visitor ${uuid} access index: ${err}`))
          }
        })

        multi.zadd(`indexes:visitor:${accessType}`, Date.now(), `0:${uuid}`, err => {
          if (err) {
            this.log(new Error(`Error adding visitor ${uuid} access index: ${err}`))
          }
        })

        multi.exec(err => {
          if (err) {
            reject(new Error(`Error updating visitor ${uuid} access index: ${err}`))
          } else {
            resolve()
          }
        })
    })
  }

  /**
   * Handle event replication
   * @param  {Object} cmd - event data
   * @param  {AccessEvent} cmd.event - access event
   */
  async onReplica(cmd) {
    const event = cmd.event
    // Update user APB data
    if (event.type === 'EXECUTED') {
      const isOuterZone = event.to.split(':')[3] === 'Внешняя'
      if (isOuterZone) {
        await this.resetUserTerra(event.user_uuid)
      } else {
        const sha = LuaLoader.getScriptSha('apb-merge.lua')
        if (sha) {
          this.mainDb_.evalsha(sha, 1, event.user_uuid, event.to, event.timestamp, err => {
            if (err) {
              this.log_.error(`Error merging user terra: ${err}`)
            }
          })
        } else {
          this.log_.error(`Error merging APB data: 'apb-merge.lua' script not loaded`)
        }
      }

      if (event.user_type === 'visitor') {
        const res = await this.readVisitorAccess(event.user_uuid)
        if (!res) {
          await this.updateAccessIndex(event.user_uuid, 'first_access')
        }
        await this.setVisitorAccess(event, !!res)
        await this.updateAccessIndex(event.user_uuid, 'last_access')
      }
    }

    if (event.type === 'EXECUTED' || event.type === 'PARTIALLY EXECUTED') {
      // Detach disposable card from user after turnstile card box
      if (event.detach_card) {
        const sha = LuaLoader.getScriptSha('detach-card.lua')
        if (sha) {
          this.mainDb_.evalsha(sha, 2, event.user_uuid, event.card_code, err => {
            if (err) {
              this.log_.error(`Error detaching card ${event.card_code} from ${event.user_uuid}: ${err}`)
            }
          })
        }
      }
    }

    super.onReplica(cmd)

    if (event.event_to_delete) {
      this.deleteEvent(event.event_to_delete)
        .catch(err => {
          this.log_.error(`Error deleting unnecessary access event ${event.event_to_delete}: ${err.message}`)
        })
    }
  }

  /**
   * Читаем дополнительные привилегии карты.
   * @param  {string} cardCode - UUID
   * @return {Promise<string[]>} array of ext privileges
   */
  readCardExtPrivileges(cardCode) {
    return new Promise((resolve, reject) => {
      this.mainDb_.hget(`card:${cardCode}`, 'ext_privileges', (err, res) => {
        if (err) { reject(new Error(`Error reading card privilege: ${err}`)) }
        else {
          resolve(res ? res.split(",") : [])
        }
      })
    })
  }

  isCardConfirm(accessPoint, cardPrivilege){
    return accessPoint.access_with_card_confirmation !== 'NEVER' &&
    (accessPoint.access_with_card_confirmation === 'ALWAYS'
    || accessPoint.access_with_card_confirmation === 'ENOUGH_PRIVILEGE' && cardPrivilege >= accessPoint.privilege
    || cardPrivilege < accessPoint.privilege && accessPoint.access_with_card_confirmation === 'NOT_ENOUGH_PRIVILEGE')
  }

  isButtonConfirm(accessPoint, cardPrivilege){
    return accessPoint.low_privilege_access_confirmation !== 'NEVER' &&
    (accessPoint.low_privilege_access_confirmation === 'ALWAYS'
    || accessPoint.low_privilege_access_confirmation === 'ENOUGH_PRIVILEGE' && cardPrivilege >= accessPoint.privilege
    || cardPrivilege < accessPoint.privilege && accessPoint.low_privilege_access_confirmation === 'NOT_ENOUGH_PRIVILEGE')
  }

  createCardConfirmRequest(accessPoint, event, reply){
    const handleCardConfirm =
      reply.reason !== 'ACCESS POINT UNBLOCKED' &&
      event.reason === 'CARD CONFIRM' ||
      (event.reason === 'ACCESS REQUEST' && this.isCardConfirm(accessPoint, event.card_privilege))

    if (handleCardConfirm) {
      let timeout = Number.parseInt(accessPoint.access_with_card_confirmation_timeout, 10)
      if (!timeout || Number.isNaN(timeout)) {
        timeout = 3000
      } else {
        timeout *= 1000
      }

      this.hookCtx_[accessPoint.uuid] = {
        request: event,
        response: reply,
        timestamp: Date.now(),
        timer: setTimeout(() => this.handleCardConfirmHookTimeout(accessPoint.uuid), timeout),
      }

      this.mqttClient_.publish(extHookReqTopic, JSON.stringify({
        request: event,
        response: reply
      }), { qos: 2 }, err => {
        if (err) {
          this.log_.error(`Error sending card confirm hook request: ${err.message}`)
        }
      })
    } // Handle card confirm hook

    return handleCardConfirm
  }

  /**
   * Подтверждаем проход картой если у карты есть флаг подтверждения и был создан запрос на подтверждение картой.
   * @param  {string}  cardCode        - UUID
   * @param  {string}  accessPoint - UUID
   * @return {Promise<boolean>}  yes or no
   */
  async confirmByCard(cardCode, accessPoint, userUuid, userPrivilege, event){
    const extPrivileges = await this.readCardExtPrivileges(cardCode).catch(err => {
      this.log_.error(`Error reading extPrivileges card ${cardCode}: ${err.message}`)
      return true
    })

    if (extPrivileges.includes('CONFIRM_ACCESS')
      && this.hookCtx_[accessPoint.uuid]
      && (event.reason === 'CARD CONFIRM' || event.reason === 'ACCESS REQUEST')
      && accessPoint.access_with_card_confirmation
      && accessPoint.access_with_card_confirmation !== 'NEVER'
    ) {
      const [profileUuid, personalAccessPoint] = await new Promise((resolve, reject) => {
        this.mainDb_.hmget(`token:${event.user_uuid}`, 'access_profile', 'access_point', (err, res) => {
          if (err) {
            reject(new Error(`Error getting user ${event.user_uuid} profile: ${err}`))
          } else {
            resolve(res)
          }
        })
      })

      const isPersonalPointAccess = personalAccessPoint && personalAccessPoint === event.access_point_uuid

      if (!isPersonalPointAccess) {
        const profilePoints = await new Promise((resolve, reject) => {
          this.mainDb_.hgetall(`access_profile_points:${profileUuid}`, (err, res) => {
            if (err) {
              reject(new Error(`Error getting profile ${profileUuid} access points: ${err}`))
            } else {
              resolve(res)
            }
          })
        })

        let hasTmpAccess = false
        let tmpAccessCached = false
        if (!profileUuid) {
          this.log_.warn(`No access profile for user ${event.user_uuid}`)
          hasTmpAccess = await this.checkTmpAccess(event.user_uuid, event.access_point_uuid)
          tmpAccessCached = true
          if (!hasTmpAccess) {
            this.handleCardConfirmHook(accessPoint.uuid, cardCode, 'FORBIDDEN', 'NO PROFILE')
            return true
          }
        }

        if (!profilePoints || !(event.access_point_uuid in profilePoints)) {
          this.log_.warn(`Access point ${event.access_point_uuid} (${event.access_point_name}) not in profile ${profileUuid}`)
          if (!tmpAccessCached ) {
            hasTmpAccess = await this.checkTmpAccess(event.user_uuid, event.access_point_uuid)
            tmpAccessCached = true
          }
          if (!hasTmpAccess) {
            this.handleCardConfirmHook(accessPoint.uuid, cardCode, 'FORBIDDEN', 'NOT IN PROFILE')
            return true
          }
        }

        if (profilePoints) {
          const scheduleUuid = profilePoints[event.access_point_uuid]
          if (scheduleUuid && !tmpAccessCached && !hasTmpAccess) {
            this.log_.verbose(`Checking schedule ${scheduleUuid} permission for user ${event.user_uuid}`)
            const inSchedule = await this.checkInSchedule(scheduleUuid)
            if (!inSchedule) {
              hasTmpAccess = await this.checkTmpAccess(event.user_uuid, event.access_point_uuid)
              if (!hasTmpAccess) {
                this.handleCardConfirmHook(accessPoint.uuid, cardCode, 'FORBIDDEN', 'NOT IN SCHEDULE')
                return true
              }
            }
          }
        }
      }

      if (this.hookCtx_[accessPoint.uuid].request.user_uuid === userUuid) {
        this.handleCardConfirmHook(accessPoint.uuid, cardCode, 'FORBIDDEN', 'SELF CARD CONFIRM')
        return true
      }

      if (accessPoint.privilege > userPrivilege) {
        this.handleCardConfirmHook(accessPoint.uuid, cardCode, 'FORBIDDEN', 'LOW PRIVILEGE CARD CONFIRM')
        return true
      }

      this.handleCardConfirmHook(accessPoint.uuid, cardCode, 'ALLOWED', 'CARD CONFIRM')
      delete this.pointsMultiFactorStorage_[accessPoint.uuid]
      this.clearAccessPointHooksCtx(event.access_point_uuid)
      return true
    }

    return false
  }

  /**
   * Handle access request event
   * @param  {AccessRequest} event - access request data
   * @return {Promise}       empty promise
   */
  async handleRequest(event) {
    const accessPoint = await this.readAccessPoint(event.access_point_uuid).catch(err => {
      this.log_.error(`Error reading accessPoint ${event.access_point_uuid}: ${err.message}`)
      return
    })

    if (await this.confirmByCard(event.card_code, accessPoint, event.user_uuid, event.card_privilege, event)) return

    const { user_notify, from_card_box, request_flag } = event
    // TODO: Перенести в правильное место
    !event.uuid && (event.uuid = genUuid())
    const eventLogData = Object.assign({}, event)
    delete eventLogData.user_notify
    delete eventLogData.request_flag
    delete eventLogData.from_card_box
    delete eventLogData.auth_factors
    delete eventLogData.auth_factors_finaly

    if (event.event_to_delete) {
      this.deleteEvent(event.event_to_delete).catch(err => {
        this.log_.error(err)
      })
    }

    this.recordEvent(eventLogData)
    event.user_notify = user_notify
    event.from_card_box = from_card_box
    event.request_flag = request_flag

    const [profileUuid] = await new Promise((resolve, reject) => {
      this.mainDb_.hmget(`token:${event.user_uuid}`, 'access_profile', 'access_point', (err, res) => {
        if (err) {
          reject(new Error(`Error getting user ${event.user_uuid} profile: ${err}`))
        } else {
          resolve(res)
        }
      })
    })

    const floors = await new Promise((resolve, reject) => {
      this.mainDb_.hgetall(`access_profile_points:${profileUuid}:floors:${event.access_point_uuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error getting profile ${profileUuid} access points: ${err}`))
        } else {
          if (!res) {
            return resolve([])
          }
          const floors = Object.keys(res).filter((floor) => {
            return res[floor].split(":")[1] <= event.card_privilege
          })
          resolve(floors)
        }
      })
    })

    const reply = {
      uuid: event.uuid,
      request_ts: event.timestamp,
      req_id: event.req_id,
      user_uuid: event.user_uuid,
      user_type: event.user_type,
      identifier_format: event.identifier_format,
      user_name: event.user_name,
      user_terra: event.user_terra,
      card_code: event.card_code,
      card_privilege: event.card_privilege,
      from: event.from,
      to: event.to,
      from_side: event.from_side,
      access_point_uuid: event.access_point_uuid,
      access_point_name: event.access_point_name,
      access_point_privilege: event.access_point_privilege,
      pin: event.pin,
      detach_card: event.detach_card,
      timestamp: Date.now(),
      tz_offset: Number.parseInt(process.env.TZ_OFFSET, 10),
      api_request_from: event.api_request_from,
      car_number: event.car_number,
      floors
    }

    this.log_.debug(`Processing access request event for ${event.user_uuid} (${event.user_name}) through ${event.access_point_uuid} (${event.access_point_name})`)
    const replies = []
    try {
      const ret = await this.checkHasAccess(event, accessPoint)

      if (this.pointsMultiFactorStorage_[event.access_point_uuid] && this.pointsMultiFactorStorage_[event.access_point_uuid].pinStatus) {
        reply.pin = this.pointsMultiFactorStorage_[event.access_point_uuid].pinStatus
      }

      if (event.identification_method === 'multi_factor' && event.auth_factors) {
        // В случае карта + пин в auth_factors хранится # как фактор пина
        const codes = event.auth_factors
          .filter(({ data }) => data !== '#')
          .reduce((acc ,{ data, type }, index) => {
            if(type === 'CARD READ') {
              acc += index ? ' ' + data : data
            }
            return acc
          }, '')
        reply.card_code = codes
      }

      if (ret.skip) {
        reply.type = 'REQUEST'
        reply.detach_card = event.detach_card

        const handleExtRequest = reply.reason !== 'ACCESS POINT UNBLOCKED' &&
          reply.reason !== 'CONFIRM BUTTON PRESSED' &&
          accessPoint.external_access_confirmation !== 'NEVER' &&
          (event.card_privilege < accessPoint.privilege && accessPoint.external_access_confirmation === 'NOT_ENOUGH_PRIVILEGE'
          || accessPoint.external_access_confirmation === 'ALWAYS'
          || accessPoint.external_access_confirmation === 'ENOUGH_PRIVILEGE' && event.card_privilege >= accessPoint.privilege)

        this.hookCtx_[event.uuid] && clearTimeout(this.hookCtx_[event.uuid].timer)

        if (handleExtRequest) {
          let timeout = Number.parseInt(accessPoint.external_access_confirmation_timeout_sec, 10)
          if (!timeout || Number.isNaN(timeout)) {
            timeout = 3000
          } else {
            timeout *= 1000
          }
          this.hookCtx_[event.uuid] = {
            request: event,
            response: reply,
            timestamp: Date.now(),
            user_uuid: event.user_uuid,
            timer: setTimeout(() => this.handleExtHookTimeout(event.uuid), timeout),
            allow_after_timeout: accessPoint.confirm_access_after_external_timeout == '1',
          }
          this.mqttClient_.publish(extHookReqTopic, JSON.stringify({
            request: event,
            response: reply
          }), { qos: 2 }, err => {
            if (err) {
              this.log_.error(`Error sending external hook request: ${err.message}`)
            }
          })
          this.createCardConfirmRequest(accessPoint, event, reply)
          return
        }

        if (this.createCardConfirmRequest(accessPoint, event, reply)) return
      } else {
        // Cleanup multi factor data
        delete this.pointsMultiFactorStorage_[accessPoint.uuid]
        if (ret.access) {
          reply.type = 'ALLOWED'
          reply.reason = ret.reason
          reply.detach_card = event.detach_card

          // Handle access multiplicity
          if (accessPoint.access_multiplicity > 1 && ret.reason !== 'ACCESS POINT') {
            let timeout = Number.parseInt(accessPoint.access_multiplicity_timeout_sec || '3')
            if (Number.isNaN(timeout) || timeout < 1) {
              timeout = 3
            }
            timeout *= 1000

            const ctx = this.apCtx_[event.access_point_uuid]
            if (ctx) {
              if (ctx.replies.length + 1 >= accessPoint.access_multiplicity) {
                ctx.replies.forEach(item => item.timestamp = Date.now())
                replies.push(...ctx.replies)
                clearTimeout(ctx.timer)
                delete this.apCtx_[event.access_point_uuid]
              } else {
                clearTimeout(ctx.timer)
                ctx.replies = ctx.replies.filter(item => item.user_uuid !== event.user_uuid)
                ctx.replies.push(reply)
                ctx.timer = setTimeout(() => {
                  this.handleCtxTimedoutReplies(event.access_point_uuid)
                }, timeout)
                return
              }
            } else {
              this.apCtx_[event.access_point_uuid] = {
                replies: [reply],
                timer: setTimeout(() => {
                  this.handleCtxTimedoutReplies(event.access_point_uuid)
                }, timeout)
              }
              return
            }
          } else { // access multiplicity end
            // Handle outer access validation hook
            const handleExtRequest = reply.reason !== 'ACCESS POINT UNBLOCKED' &&
              reply.reason !== 'CONFIRM BUTTON PRESSED' &&
              accessPoint.external_access_confirmation !== 'NEVER' &&
              (event.card_privilege < accessPoint.privilege && accessPoint.external_access_confirmation === 'NOT_ENOUGH_PRIVILEGE'
              || accessPoint.external_access_confirmation === 'ALWAYS'
              || accessPoint.external_access_confirmation === 'ENOUGH_PRIVILEGE' && event.card_privilege >= accessPoint.privilege)

            this.hookCtx_[event.uuid] && clearTimeout(this.hookCtx_[event.uuid].timer)

            if (handleExtRequest) {
              let timeout = Number.parseInt(accessPoint.external_access_confirmation_timeout_sec, 10)
              if (!timeout || Number.isNaN(timeout)) {
                timeout = 3000
              } else {
                timeout *= 1000
              }
              this.hookCtx_[event.uuid] = {
                request: event,
                response: reply,
                timestamp: Date.now(),
                timer:  setTimeout(() => this.handleExtHookTimeout(event.uuid), timeout),
                allow_after_timeout: accessPoint.confirm_access_after_external_timeout == '1',
              }

              this.mqttClient_.publish(extHookReqTopic, JSON.stringify({
                request: event,
                response: reply
              }), { qos: 2 }, err => {
                if (err) {
                  this.log_.error(`Error sending external hook request: ${err.message}`)
                }
              })
              this.createCardConfirmRequest(accessPoint, event, reply)
              return
            } // Handle outer access validation hook
            if (this.createCardConfirmRequest(accessPoint, event, reply)) return
          }
        } else {
          reply.type = 'FORBIDDEN'
          reply.reason = ret.reason

          // Clear multiplicity context if any
          const ctx = this.apCtx_[event.access_point_uuid]
          if (ctx) {
            replies.push(...(ctx.replies.map(item => {
              item.type = 'FORBIDDEN'
              item.reason = 'INSUFFICIENT MULTIPLICITY'
              item.timestamp = Date.now()
              return item
            })))
            clearTimeout(ctx.timer)
            delete this.apCtx_[event.access_point_uuid]
          }
        }
      }
    } catch (err) {
      this.log_.error(`Error checking user ${event.user_uuid} access through ${event.access_point_uuid}: ${err}`)
      reply.reason = 'ERROR'
      reply.type = 'FORBIDDEN'
    }

    replies.unshift(reply)

    replies.forEach(item => {
      const message = JSON.stringify(item)
      this.log_.info(`Sending ${item.type} for ${event.user_uuid} through ${event.access_point_uuid}`)
      this.mqttClient_.publish(commandsTopic, message, { qos: 2 }, err => {
        if (err) {
          this.log_.error(`Error sending access command (${message}): ${err.message}`)
        }
      })

      // TODO: Возможно, здесь не стоит удалять признак detach_card
      item.type !== 'REQUEST' && delete item.detach_card
      item.type !== 'REQUEST' && this.recordEvent(item, true)

      // Generate executed event on unblocked door
      if (item.reason === 'ACCESS POINT UNBLOCKED') {
        const message = JSON.stringify({
          type: 'EXECUTED',
          access_response: item,
          timestamp: Date.now(),
          access_point_uuid: item.access_point_uuid
        })

        this.mqttClient_.publish(eventsTopic, message, { qos: 2 }, err => {
          if (err) {
            this.log_.error(`Error sending access execution event (${message}): ${err}`)
          }
        })
      }
    }) // forEach
  }

  handleCtxTimedoutReplies(apUuid) {
    const ctx = this.apCtx_[apUuid]
    if (!ctx) {
      return
    }

    clearTimeout(ctx.timer)
    ctx.replies.forEach(item => {
      item.type = 'FORBIDDEN'
      item.reason = 'INSUFFICIENT MULTIPLICITY'
      item.timestamp = Date.now()
      const message = JSON.stringify(item)
      this.log_.info(`Sending ${item.type} for ${item.user_uuid} through ${item.access_point_uuid}`)
      this.mqttClient_.publish(commandsTopic, message, { qos: 2 }, err => {
        if (err) {
          this.log_.error(`Error sending access command (${message}): ${err}`)
        }
      })

      delete item.detach_card
      this.recordEvent(item, true)
    })
    delete this.apCtx_[apUuid]
  }

  /**
   * Handle access execution event
   * @param  {object}  event - access execution data
   * @return {Promise}       empty promise
   */
  async handleExecution(event) {
    if (event.access_response) {
      const allowed = event.access_response
      delete event.access_response
      event.response_ts = allowed.timestamp
      delete allowed.timestamp
      delete allowed.type

      Object.keys(allowed).forEach(param => {
        event[param] = allowed[param]
      })
    } else {
      // Anonymous by remote button pressed
      event = Object.assign(event, {
        reason: 'REMOTE BUTTON PRESSED',
        type: event.type,
        from: event.from || event.point.side_a_terra,
        to: event.to || event.point.side_b_terra,
        access_point_name: event.access_point_name || event.point.name
      })
    }
    delete event.point
    if (event.detach_card) {
      const sha = LuaLoader.getScriptSha('detach-card.lua')
      if (sha) {
        this.mainDb_.evalsha(sha, 2, event.user_uuid, event.card_code, err => {
          if (err) {
            this.log_.error(`Error detaching card ${event.card_code} from ${event.user_uuid}: ${err}`)
          }
        })
        event.detached_card = event.card_code
      } else {
        this.log_.error(`Script detach-card.lua was not found!`)
      }
    }

    if (event.type === 'EXECUTED') {
      const isOuterZone = event.to.split(':')[3] === 'Внешняя'
      if (isOuterZone) {
        await this.resetUserTerra(event.user_uuid)
      } else {
        await this.setUserTerra(event.user_uuid, event.to, event.timestamp, event.access_point_uuid)
      }
      if (event.user_type === 'visitor') {
        const res = await this.readVisitorAccess(event.user_uuid)
        if (!res) {
          await this.updateAccessIndex(event.user_uuid, 'first_access')
        }
        await this.setVisitorAccess(event, !!res)
        await this.updateAccessIndex(event.user_uuid, 'last_access')
      }
      this.handleOnGuardAutomation(event)
    }

    this.recordEvent(event, true)
  }

  /**
   * Handle access point guard-on automation counter
   * @param {object} event - access execution event
   */
  handleOnGuardAutomation(event) {
    const sha = LuaLoader.getScriptSha('update-security-counter.lua')
    if (sha) {
      this.log_.debug(`Checking security automation for ${event.access_point_uuid}`)
      this.mainDb_.evalsha(sha, 3, event.user_uuid, event.access_point_uuid, event.from_side, (err, res) => {
        if (err) {
          this.log_.error(`Error updating on guard automation counter: ${err}`)
        } else {
          const point = res[0]
          const on = res[1] === 'on'
          if (point) {
            this.log_.info(`Sending guard ${res[1]} for access point ${point}`)
            this.mqttClient_.publish(`/${config.serial}${config.automation_topic}`, JSON.stringify({
              type: 'ACCESS POINT',
              access_point: point,
              state: on ? 'GUARDED' : 'NORMAL',
              author_id: event.user_uuid,
              author_name: event.user_name,
              author_type: 'staff'
            }))
          }
        }
      })
    } else {
      this.log_.error(`Script update-security-counter.lua`)
    }
  }

  /**
   * Handle access unexecuted event
   * @param  {object}  event - access unexecuted data
   * @return {Promise}       empty promise
   */
  async handleUnExecution(event) {
    const allowed = event.access_response || {}
    delete event.access_response
    event.response_ts = allowed.timestamp || event.timestamp
    delete allowed.timestamp
    delete allowed.type

    Object.keys(allowed).forEach(param => {
      event[param] = allowed[param]
    })

    if (allowed.detach_card) {
      const sha = LuaLoader.getScriptSha('detach-card.lua')
      if (sha) {
        this.mainDb_.evalsha(sha, 2, allowed.user_uuid, allowed.card_code, err => {
          if (err) {
            this.log_.error(`Error detaching card ${allowed.card_code} from ${allowed.user_uuid}: ${err}`)
          }
        })
        allowed.detached_card = allowed.card_code
      } else {
        this.log_.error(`Script detach-card.lua was not found!`)
      }
    }

    this.recordEvent(event, true)
  }

  /**
   * Handle new access event
   * @param  {AccessRequest} event - event to handle
   * @return {Promise}       empty promise on success
   */
  async handleEvent(event) {
    if (!event.access_point_uuid || !event.timestamp) {
      this.log_.error(`Invalid access event: ${JSON.stringify(event)}`)
      return
    }

    switch (event.type) {
      case 'REQUEST':
        await this.handleRequest(event)
        break
      case 'PARTIALLY EXECUTED':
      case 'EXECUTED':
        await this.handleExecution(event)
        break
      case 'UNEXECUTED':
        await this.handleUnExecution(event)
        break
      default:
        this.log_.error(`Unexpected access event of type ${event.type}: ${JSON.stringify(event)}!`)
    }
  }

  handleExtHook(event) {
    const ctx = this.hookCtx_[event.request_uuid]
    if (!ctx) {
      return this.log_.warn(`Got access request external hook response ${event.request_uuid} too late, skipping`)
    }
    delete this.hookCtx_[event.request_uuid]
    this.clearAccessPointHooksCtx(ctx.request.access_point_uuid)

    ctx.response.type = event.resolution
    ctx.response.reason = 'EXTERNAL RESOLUTION'

    this.sendReply(ctx.response)

    clearTimeout(ctx.timer)
  }

  handleCardConfirmHook(uuid, cardCode, type, reason) {
    const ctx = this.hookCtx_[uuid]
    if (!ctx) {
      return this.log_.warn(`Got card confirm hook ${uuid} too late, skipping`)
    }
    delete this.hookCtx_[uuid]
    this.clearAccessPointHooksCtx(uuid)

    ctx.response.type = type
    ctx.response.reason = reason
    ctx.response.confirming_card_code = cardCode

    this.sendReply(ctx.response)

    clearTimeout(ctx.timer)
  }

  handleExtHookTimeout(uuid) {
    const ctx = this.hookCtx_[uuid]
    if (!ctx) {
      return
    }
    delete this.hookCtx_[uuid]

    this.log_.warn(`External hook timeout expired for request ${uuid}`)

    if (!ctx.allow_after_timeout) {
      ctx.response.type = 'FORBIDDEN'
      ctx.response.reason = 'EXTERNAL RESOLUTION TIMEOUT'
    }

    this.sendReply(ctx.response)
  }

  handleCardConfirmHookTimeout(uuid) {
    const ctx = this.hookCtx_[uuid]
    if (!ctx) {
      return
    }
    delete this.hookCtx_[uuid]

    this.log_.warn(`Card confirm hook timeout expired for access point uuid: ${uuid}`)

    ctx.response.type = 'FORBIDDEN'
    ctx.response.reason = 'CARD CONFIRM TIMEOUT'

    this.sendReply(ctx.response)
  }

  sendReply(reply) {
    delete reply.detach_card
    this.recordEvent(reply, true)

    const message = JSON.stringify(reply)
    this.log_.info(`Sending ${reply.type} for ${reply.user_uuid} through ${reply.access_point_uuid}`)
    this.mqttClient_.publish(commandsTopic, message, { qos: 2 }, err => {
      if (err) {
        this.log_.error(`Error sending access command (${message}): ${err.message}`)
      }
    })
  }
}

module.exports = AccessEventsHandler
