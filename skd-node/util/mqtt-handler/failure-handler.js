const config = require('config')
const mqtt = require('mqtt')
const intel = require("intel");
const log = intel.getLogger('REST.MQTT_CLIENT_HANDLER')
const AccessPointModel = require('../../nosql/access-point')

class MqttFailureHandler {
    constructor() {
        this.topic = `/${config.serial}/events/failure`
        this.qos = 2
        this.mqtt = mqtt.connect(config.mqtt_server)
    }

    async handle(event) {
      try {
        const point = await AccessPointModel.findById(event.access_point)
        if(point){
          const devices = await AccessPointModel.readPointDevices(point)
          const data = point.data_
          const isFailurePoint = devices.some(device => device.error_status)
          data.failure_state = isFailurePoint ? 1 : ''
          log.debug(`Updating access point ${event.access_point} with: ${JSON.stringify(event)}`)
          await point.update(data)
        }
      } catch (err) {
        log.err(`Error MQTT MqttFailureHandler handle: ${err.message}`)
      }
    }
}

module.exports = new MqttFailureHandler()