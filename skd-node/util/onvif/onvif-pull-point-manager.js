const intel = require('intel')
const genUuid = require('uuid/v1')
const path = require('path')
const config = require('config')
const mqtt = require('mqtt')
const { DateTime } = require('luxon')
const ONVIF = require(path.join(__dirname, './onvif-common'))

const log = intel.getLogger('REST.ONVIF.PULL_POINT')
let PULL_POINTS = {}
let TIMER = null
const MAX_MESSAGES = 30

const client = mqtt.connect(config.mqtt_server)
const NOTIFICATION_TOPIC = '/' + config.serial + config.notification_events_topic
client.on('connect', () => {
  log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
  client.subscribe(config.events_replica)
  client.subscribe(NOTIFICATION_TOPIC)
})
client.on('message', (topic, message) => {
  const ids = Object.keys(PULL_POINTS)
  if (!ids.length) { return }

  try {
    if (topic === NOTIFICATION_TOPIC) {
      const event = JSON.parse(message)
      if (event.code === 2001) {
        ids.forEach(id => {
          const point = PULL_POINTS[id]
          if (point.send_accidents) { point.pushEvent(event) }
        })
      }
      return
    }

    const replica = JSON.parse(message)
    if (replica.event_type !== 'notification' || replica.event.type === 'INFO') { return }
    ids.forEach(id => {
      const point = PULL_POINTS[id]
      if (replica.event.code && replica.event.code > 1000 && replica.event.code < 2000) {
        if (point.send_faults) { point.pushEvent(replica.event) }
      } else {
        if (point.send_accidents) { point.pushEvent(replica.event) }        
      }
    })
  } catch(err) {
    log.error(`Error parsing event: ${err.message}`)
  }
})

class PullPoint {
  constructor(id, expire, filter) {
    this.id_ = id
    this.expire_ = expire
    this.queue_ = []
    this.sendAccidents_ = true
    this.sendFaults_ = true

    if (filter) {
      switch (filter.dialect) {
        case ONVIF.WSBN_TOPIC_DIALECT_CONCRETE_URL:
          this.sendAccidents_ = filter.expression === 'tns1:Device/tmk:AccessControl/tmk:Accident'
          this.sendFaults_ = filter.expression === 'tns1:Device/tmk:AccessControl/tmk:Fault'
          break
        case ONVIF.WSBN_ONVIF_TOPIC_DIALECT_CONCRETE_SET_URL:
          this.sendAccidents_ = (filter.expression === 'tns1:Device/tmk:AccessControl/tmk:Accident') ||
                                (filter.expression === 'tns1:Device/tmk:AccessControl//') ||
                                (filter.expression === 'tns1:Device//')
          this.sendFaults_ = (filter.expression === 'tns1:Device/tmk:AccessControl/tmk:Fault') ||
                             (filter.expression === 'tns1:Device/tmk:AccessControl//') ||
                             (filter.expression === 'tns1:Device//')
         break
      }
    }
  }

  get id() { return this.id_ }
  get queue_length() { return this.queue_.length }
  get send_accidents() { return this.sendAccidents_ }
  get send_faults() { return this.sendFaults_ }

  get expire() { return this.expire_ }
  set expire(value) { this.expire_ = value }

  isExpired() { return Date.now() > this.expire_*1000 }

  pushEvent(event) {
    if (this.queue_.length === MAX_MESSAGES) { this.queue_.shift() }
    this.queue_.push(event)
  }

  popEvent() {
    return this.queue_.shift()
  }
}

class OnvifPullPointManager {
  static createNew(expire, filter) {
    const id = genUuid()
    const now = Math.round(Date.now()/1000)
    const expire_ = expire ? expire : (now + ONVIF.PULL_POINT_TIMEOUT_SEC)
    const pullPoint = new PullPoint(id, expire_, filter)
    PULL_POINTS[id] = pullPoint

    if (!TIMER) { TIMER = setInterval(() => OnvifPullPointManager.removeExpiredPoints(), 60000) }

    log.info(`Created new pull point ${pullPoint.id}, with expiration at ${DateTime.fromSeconds(expire_).toFormat('dd.MM.yyyy HH:mm:ss')}`)

    return pullPoint
  }

  static remove(id) {
    delete PULL_POINTS[id]
    if (!Object.keys(PULL_POINTS).length) { clearInterval(TIMER); TIMER = null }
  }

  static get(id) {
    return PULL_POINTS[id]
  }

  static removeExpiredPoints() {
    Object.keys(PULL_POINTS).forEach(id => {
      const point = PULL_POINTS[id]
      if (point.isExpired()) {
        log.warn(`Pull point ${point.id} expired at ${DateTime.fromSeconds(point.expire).toFormat('dd.MM.yyyy HH:mm:ss')}, removing`)
        delete PULL_POINTS[id]
      }
    })

    if (!Object.keys(PULL_POINTS).length) { clearInterval(TIMER); TIMER = null }
  }
}

process.on('SkdClose', () => { clearInterval(TIMER); PULL_POINTS = {} })

module.exports = OnvifPullPointManager
