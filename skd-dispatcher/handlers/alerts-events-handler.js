const intel = require('intel')
const EventsHandlerImpl = require('./events-handler-impl')
const config = require('config')
const redis = require('redis')
const db = redis.createClient(config.redis_main)

const log = intel.getLogger('DISPATCHER.EVENT.ALERTS')

class AlertsEventsHandler extends EventsHandlerImpl {

    constructor() {
        super(log)
    }

    get TYPE() { return 'alerts' }

    get ALERT_POINTS_LIST() {
      return 'access_points_alerts_list'
    }

    get ALERT_TYPES() {
      return {
        'Взлом точки прохода': 'BREAK',
        'Удержание двери на точке прохода': 'HOLD',
      }
    }

    get ALERTS_HASH_KEY () { return 'access_points_alerts'}

    readAlertJson(key, type){
      return new Promise((resolve, reject) => {
          db.hget(key, type, (err, res) => {
            if (err) {
              reject(new Error(`Error setting user ${key} current territory: ${err}`))
            } else {
              resolve(JSON.parse(res))
            }
          })
      })
    }

    async recordEvent(event, _, skipReplication = false){
      if (!this.ALERT_TYPES[event.event_reason]) return

      const type = this.ALERT_TYPES[event.event_reason]
      const key = `${this.ALERTS_HASH_KEY}:${event.source}`
      const alert = await this.readAlertJson(key, type)
      const access_point_uuid = event.source
      const count = alert ? alert.count : 0
      const json = {
        type,
        access_point_uuid,
        first: alert ? alert.first : event.timestamp,
        last: event.timestamp,
        access_point_name: event.access_point_name,
        uuid: event.uuid,
        reason: event.reason,
        count: count + 1
      }

      const jsonString = JSON.stringify(json)
      const multi = db.multi()

      multi.hmset(key, [type, jsonString])
      multi.lrem(this.ALERT_POINTS_LIST, 1, access_point_uuid)
      multi.rpush(this.ALERT_POINTS_LIST, access_point_uuid)

      if (!skipReplication) this.replicateEventToAllControllers(event, this.TYPE)

      return await new Promise((resolve, reject) => {
        multi.exec(err => {
          if (err) {
            log.error(`Error on recording alert: ${err}`)
            reject(false)
          }

          resolve(true)
        })
      })
    }

    async handleEvent(event) {
      if(event.type === 'ALERT') {
        await this.recordEvent(event)
      }

      if(event.type === 'INFO') {
        event.skip_record_to_redis = true
        // По окончанию тревоги отправляем по sse команду для завершения анимации без ее записи в БД
        await super.recordEvent(event)
      }
    }

}

module.exports = new AlertsEventsHandler()