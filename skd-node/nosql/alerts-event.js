/**
 * AlertsEvent model implementation
 * @module nosql/event
 * @see AlertsModel
 */

const EventModel = require('./event')
const EventSender = require('../util/event-sender')
const mqttHandler = require('../util/mqtt-handler/index')

const sendAuditEvent = (reason = 'Принятие тревоги', alert = {}, user = {}) => {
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

        alert_description: `${alert.event_reason} "${alert.access_point_name}", Дата: ${alert.event_date}, Время: ${alert.event_time}`
    })
}

const sendClientAlertEvent = message => {
    // #alert-325 отправляем sse на клиент для обновления компонента alerts ('CLIENT_DELETE_ALERT' - случайное название без логики для использования)
    // тело message может быть любым, как и тип, кроме задейстованных в логике
    message.type = 'CLIENT_DELETE_ALERT'
    mqttHandler.sendMessage(AlertsModel.TYPE, message)
}

/**
 * @class AlertsModel represents audit event db model
 * @extends EventModel
 * @alias AlertsModel
 */
class AlertsModel extends EventModel {

    static get TYPE() { return 'alerts' }

    static getAlerts() {
        return new Promise((resolve, reject) => {
            AlertsModel.readAll()
                .then(data => {
                    data = data.map(item => item.data_)
                    resolve(data)
                })
                .catch(err => reject(err))
        })
    }

    static getSortedAlerts() {
        return new Promise((resolve, reject) => {
            AlertsModel.readAll()
                .then(data => {
                    data = AlertsModel.sortAlertsByAccessPoints(data)
                    resolve(data)
                })
                .catch(err => reject(err))
        })
    }

    static getAlertsOfAccessPoint(uuid) {
        return new Promise((resolve, reject) => {
            AlertsModel.readAll()
                .then(data => {
                    data = data.filter(item => item.data_.access_point_uuid == uuid)
                    resolve(data)
                })
                .catch(err => reject(err))
        })
    }

    static getAccessPoints() {
        return new Promise((resolve, reject) => {
            AlertsModel.readAll()
                .then(data => {
                    const accessPoints = Object.keys(AlertsModel.sortAlertsByAccessPoints(data))
                    resolve(accessPoints)
                })
                .catch(err => reject(err))
        })
    }

    static deleteAlert(data, audit = true) {
        return new Promise((resolve, reject) => {
            AlertsModel.deleteById(data.uuid)
                .then(() => {
                    sendClientAlertEvent(data.alert)
                    if(audit) sendAuditEvent(data.reason || 'Принятие тревоги', data.alert, data.user)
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
        alert = alert.data_ // Данные принимаемой тревоги из редиса
        alert.comment = data.alert.comment || '' // Получаем комментарий для принятой тревоги с клиента

        const uuid = alert.uuid // uuid тревоги
        const reason = 'Принятие тревоги' // название события
        const user = data.user // пользователь принявший тревогу

        return { uuid, reason, alert, user }
    }

    static deleteAccessPointAlerts(data) {
        return new Promise((resolve, reject) => {
            AlertsModel.getAlertsOfAccessPoint(data.uuid)
                .then(alerts => {
                    // eslint-disable-next-line promise/no-nesting
                    AlertsModel.deleteGroup(alerts, data)
                        .then(uuids => resolve(uuids))
                        .catch(err => { throw err })
            }).catch(err => reject(err))
        })

    }

    static deleteAllAlerts(user) {
        return new Promise((resolve, reject) => {
            AlertsModel.readAll()
                .then(alerts => {
                    const promises = alerts.map(alert => AlertsModel.deleteAlert(alert, false))
                    return Promise.all(promises).then(() => {
                        const currentDate = new Date()
                        const setTime = time => time < 10 ? '0' + time : time
                        const event_date = setTime(currentDate.getDate()) + "." + setTime((currentDate.getMonth()+1)) + "."  + setTime(currentDate.getFullYear())
                        const event_time = setTime(currentDate.getHours()) + ":" + setTime(currentDate.getMinutes()) + ":" + setTime(currentDate.getSeconds())
                        sendAuditEvent('Сброс всех тревог', {uuid: 0, comment: 'Был выполнен сброс всех тревог системы', event_reason: 'Очистка системы от тревог', access_point_name: 'Все точки прохода', event_time, event_date }, user)
                    })
                })
                .then(data => resolve(data))
                .catch(err => reject(err))
        })
    }

    static count(uuid) {
        return new Promise((resolve, reject) => {
            AlertsModel.readAll()
                .then(data => {
                    if(uuid) data = (AlertsModel.sortAlertsByAccessPoints(data)[uuid] || []).length
                    else data = (data || []).length
                    // Во всем проекте результат возвращается через объект со свойством count
                    const result = { count: data }
                    resolve(result)
                })
                .catch(err => reject(err))
        })
    }

    static sortAlertsByAccessPoints(alerts) {
        const list = {}
        // Сортируем по точкам прохода
        alerts.forEach(alert => {
            alert = alert.data_ // Ответ от БД это объект со свойством data_, который является тревогой
            list[alert.access_point_uuid] ? list[alert.access_point_uuid].push(alert) : list[alert.access_point_uuid] = [alert]
        })
        Object.keys(list).forEach(key => list[key].sort((a, b) => a.timestamp - b.timestamp)) // Сортируем по времени
        return list
    }

    constructor(params) {
        super(params)
    }

    get TYPE() {
        return 'alerts'
    }

}

module.exports = AlertsModel
