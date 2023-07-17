/**
 * AlertsEvent model implementation
 * @module nosql/event
 * @see AlertsModel
 */

const NotificationEventModel = require('./notification-event')
const EventSender = require('../util/event-sender')
const mqttHandler = require('../util/mqtt-handler/index')
const config = require('config')
const redis = require('redis')
const db = redis.createClient(config.redis_main)
const DateTime = require('luxon').DateTime
const replicator = require('../util/replicator')
const Util = require('./util')

replicator.on('deleteAlert', () => AlertsModel.onReplica())

const sendAuditEvent = (reason = 'Принятие тревоги', alert = {}, user = {}) => {
  const timestamp = +alert.first
  const date = DateTime.fromMillis(timestamp).toFormat('dd.MM.yyyy')
  const time = DateTime.fromMillis(timestamp).toFormat('HH:mm:ss')

    EventSender.sendEvent({
        reason,
        object_type: AlertsModel.TYPE,
        object_id: alert.uuid,
        object_name: `Тревога ${alert.uuid}`,
        author_id: user.login,

        object_uuid: alert.uuid,
        author_role: user.role,
        author_login: user.login,
        author_name: user.author_full_name,
        author_link: user.author_link,
        author_image: user.author_image,
        author_comment: alert.comment || '',

        alert_description: `${alert.reason}, Дата: ${date}, Время: ${time}`
    })
}

const sendClientAlertEvent = (message = {}) => {
    // #alert-325 отправляем sse на клиент для обновления компонента alerts ('CLIENT_DELETE_ALERT' - случайное название без логики для использования)
    // тело message может быть любым, как и тип, кроме задейстованных в логике
    message.type = 'CLIENT_DELETE_ALERT'
    mqttHandler.sendMessage(AlertsModel.TYPE, message)
}

/**
 * @class AlertsModel represents alerts by point event db model
 * @extends EventModel
 * @alias AlertsModel
 */
class AlertsModel {
    constructor(params){
      this.data_ = { events: params }
    }
    static get TYPE() { return 'alerts' }

    static get ALERTS_HASH () { return 'access_points_alerts' }

    static get LIST_KEY() { return 'access_points_alerts_list' }

    static get ALERT_CODES_TYPES() {
      return {
        5002: 'BREAK',
        5001: 'HOLD',
      }
    }

    static getSortedAlerts() {
        return new Promise((resolve, reject) => {
          AlertsModel.sortAlertsByAccessPoints()
                .then(data => {
                    resolve(data)
                })
                .catch(err => reject(err))
        })
    }

    static getAccessPoints() {
      return new Promise((resolve, reject) => {
        AlertsModel.sortAlertsByAccessPoints()
            .then(data => {
                const accessPoints = Object.keys(data)
                resolve(accessPoints)
            })
            .catch(err => reject(err))
      })
    }

    static deleteAlertPoint(uuid){
      return new Promise((resolve, reject) => {
        db.lrem(this.LIST_KEY, 0, uuid, err =>{
          if (err){
            reject(err)
          }
          resolve()
        })
      })
    }

    static onReplica(){
        sendClientAlertEvent()
    }

    static async deletePointAlert(alert){
      const accessPointUuid = alert.access_point_uuid
      const key = `${this.ALERTS_HASH}:${accessPointUuid}`
      await this.deleteAlertType(key, alert.type)
      const pointAlertsExists = await Util.exists(db, key)
      if (!pointAlertsExists) await this.deleteAlertPoint(accessPointUuid)
    }

    static replicateDeleteToAllControllers(alert){
      replicator.replicateNative(alert, 'deleteAlert').catch(err => this.log_.error(`Error replicating delete alert event: ${err.message}`))
    }

    static async deleteAlert(data, audit = true) {
        const alert = data.alert
        return new Promise((resolve, reject) => {
              this.deletePointAlert(alert)
                .then(() => {
                    if(audit) sendAuditEvent(data.reason || 'Принятие тревоги', alert, data.user)
                    replicator.replicate('event/delete-alert.lua', [alert.access_point_uuid, alert.type])
                    sendClientAlertEvent(alert)
                    resolve(data.uuid)
                })
                .catch(err => reject(err))
        })
    }

    static deleteGroup(alerts, data) {
        const promises = alerts.map(alert => {
            data = AlertsModel.convertAlertDataForAuditEvent(alert, data)
            return AlertsModel.deleteAlert(data)
        })

        return Promise.all(promises)
    }

    static convertAlertDataForAuditEvent(alert, data) {
        alert.comment = data.alert.comment || '' // Получаем комментарий для принятой тревоги с клиента

        const uuid = alert.uuid // uuid тревоги
        const reason = 'Принятие тревоги' // название события
        const user = data.user // пользователь принявший тревогу

        return { uuid, reason, alert, user }
    }

    static deleteAccessPointAlerts(data) {
      const uuid = data.alert.access_point_uuid
      return new Promise((resolve, reject) => {
      AlertsModel.readPointAlerts(uuid)
              .then(alerts => {
                  // eslint-disable-next-line promise/no-nesting
                  AlertsModel.deleteGroup(alerts, data)
                      .then(uuids => resolve(uuids))
                      .catch(err => { throw err })
          }).catch(err => reject(err))
      })
    }

    static count(uuid) {
        return new Promise((resolve, reject) => {
            AlertsModel.sortAlertsByAccessPoints()
                .then(data => {
                    const count = (data[uuid] || []).length
                    // Во всем проекте результат возвращается через объект со свойством count
                    const result = { count }
                    resolve(result)
                })
                .catch(err => reject(err))
        })
    }

    static async readPointAlerts(uuid){
      return new Promise((resolve, reject) => {
        db.hgetall(`${this.ALERTS_HASH}:${uuid}`, (err, alerts) => {
          if (err) {
            reject(err)
          }
          resolve(alerts ?
            Object.values(alerts).map(alert => JSON.parse(alert)) : null
          )
        })
      })
    }

    static async create(params){
      const multi = db.multi()
      const events = params.events

       // Старые тревоги приходили объектом в params. Старые тревоги не поддерживаются.
       if (!events)  {
        return Promise.reject(new Error('This alert type is deprecated'))
      }

      // У каждого типа тревоги есть access_point_uuid
      const [ { access_point_uuid } ] = events
      const key = `${this.ALERTS_HASH}:${access_point_uuid}`
      if (!await Util.exists(db, key)) {
        multi.rpush(this.LIST_KEY, access_point_uuid)
      }

      events.forEach(event => {
        const { type } = event
        multi.hset(key, type, JSON.stringify(event))
      })

      return new Promise((resolve, reject) => {
        multi.exec(err => {
          if (err) {
            reject(err)
          }
          resolve()
        })
      })
    }

    static async readAllIds(){
      return await new Promise((resolve, reject) => {
        db.lrange(this.LIST_KEY, 0, -1, (err, results) => {
            if (err) { return reject(new Error(`Error getting list: ${err}`)) }
            resolve(results)
          })
      })
    }

    static async readList(alertedPointsUuids){
      const alertsData = await Promise.all(alertedPointsUuids.map(uuid => this.readPointAlerts(uuid, false)))

      return alertsData.map(data => new AlertsModel(data))
    }

    static async sortAlertsByAccessPoints() {
      const alertedPointsUuids = await this.readAllIds()
      const list = {}
      for (let i = 0; i < alertedPointsUuids.length; i++){
        const uuid = alertedPointsUuids[i]
        list[uuid] = []
        const pointsAlerts = await this.readPointAlerts(uuid)
        pointsAlerts?.forEach(alert => {
          list[uuid].push(alert)
        })
      }

      return list
    }

    static deleteAlertType(key, type) {
      return new Promise((resolve, reject) => {
        db.hdel(key, type, err => {
          if (err) {
            reject(err)
          }
          resolve()
        })
      })
    }

    static readAlert(uuid, type){
      return new Promise((resolve, reject) => {
        db.hget(`${this.ALERTS_HASH}:${uuid}`, type, (err, res) => {
          if (err) {
            reject(err)
          }
          resolve(JSON.parse(res))
        })
      })
    }

    static async getViolations(uuid, type, cursor, pageSize) {
      const alert = await this.readAlert(uuid, type)
      const count = alert.count
      const violations = []
      let diff = pageSize || 200

      // Ищем нужные notification события в заданом временном интервале
      while (diff > 0) {
        const { events, cursor: cur } = await NotificationEventModel.findByTimeInterval(alert.first, alert.last, diff, cursor)
        const filteredViolations = events.filter(event =>
          this.ALERT_CODES_TYPES[event.error_code] === type
          && event.source === uuid
          && event.type === 'ALERT'
        )
        cursor = cur
        violations.push(...filteredViolations)
        diff = pageSize - violations.length
      }

      return {events: violations, count }
    }

    json(){
      return this.data_
    }

}

module.exports = AlertsModel
