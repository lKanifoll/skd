const mqtt = require('mqtt')
const intel = require('intel')
const config = require('config')
const ErrorLoggerModel = require('../nosql/error-logger')

const log = intel.getLogger('REST.ERROR_LOGGER')
const logErrorTopic = '/' + config.serial + config.log_error_topic

class ErrorLogger {
  static init(){
    this.mqttClient_ = mqtt.connect(config.mqtt_server)
    this.mqttClient_.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.mqttClient_.on('connect', () => {
      log.info('Successfully connected to MQTT server ' + config.mqtt_server)
      this.mqttClient_.subscribe(logErrorTopic + '/REST', err => {
        if (err) { return log.error(`Error subscribing to rest error logs: ${err.message}`) }
      })
      this.mqttClient_.subscribe(logErrorTopic + '/EXECUTOR', err => {
        if (err) { return log.error(`Error subscribing to executor error logs: ${err.message}`) }
      }, { qos: 2 })
      this.mqttClient_.subscribe(logErrorTopic + '/DISPATCHER', err => {
        if (err) { return log.error(`Error subscribing to dispatcher error logs: ${err.message}`) }
      }, { qos: 2 })

      this.mqttClient_.on('message', async (_topic, message) => {
        await ErrorLoggerModel.record(message.toString()).catch(err => {
          // Чтобы избежать циклического вызова колбэка использую console.log заместо log.error
          console.log(`Error on record error log ${err}`)
        })
      })
    })
  }

  static closeMqtt() {
    this.mqttClient_.end()
  }
}

process.on('SkdClose', () => {
  ErrorLogger.closeMqtt()
})

module.exports = ErrorLogger
