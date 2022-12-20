const config = require('config')
const mqtt = require('mqtt')
const intel = require("intel");
const log = intel.getLogger('REST.MQTT_CLIENT_HANDLER')
const AccessPointModel = require('../../nosql/access-point')

class MqttAlertsHandler {
    constructor() {
        this.topic = `/${config.serial}/events/alerts`
        this.qos = 2
        this.mqtt = mqtt.connect(config.mqtt_server)
    }

    async handle(event) {
        if(event.type === 'ALERT') await this.setAlertStateForAccessPoint(event) // Устанавливаем alert_state в точке прохода в true
        if(event.type === 'INFO') await this.removeAlertStateForAccessPoint(event) // Устанавливаем alert_state в точке прохода в false
    }

    async setAlertStateForAccessPoint(event) {
        AccessPointModel.findById(event.access_point_uuid).then(point => {
            if(point) {
                const data = point.data_
                data.alert_state = 1 // Любое положительное значение для проверки на true/false
                log.debug(`Updating access point ${event.access_point_uuid} with: ${JSON.stringify(event)}`)
                // После обновления данных "point.update" в точке прохода запускается флоу с type -> "ACCESS POINT STATE CHANGED"
                // Передаем в source -> 'alerts', чтобы предотвратить запуск флоу в replicator.js
                return point.update(data, 'alerts')
            }
        }).catch(err => log.error(`Error MQTT setAlertStateForAccessPoint: ${err.message}`))
    }

    async removeAlertStateForAccessPoint(event) {
        AccessPointModel.findById(event.access_point_uuid).then(point => {
            if(point) {
                const data = point.data_
                data.alert_state = ''
                log.debug(`Updating access point ${event.access_point_uuid} with: ${JSON.stringify(event)}`)
                return point.update(data)
            }
        }).catch(err => log.error(`Error MQTT removeAlertStateForAccessPoint: ${err.message}`))
    }
}

module.exports = new MqttAlertsHandler()