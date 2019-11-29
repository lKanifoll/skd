const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')
const util = require('util')

const log = intel.getLogger('REST.MQTT_HANDLER')
const logAllTopic = '/' + config.serial + config.log_all_topic + '/REST'
const logErrorTopic = '/' + config.serial + config.log_error_topic + '/REST'

let client = mqtt.connect(config.mqtt_server)
client.on('connect', () => {
  log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
})

client.on('error', err => {
  log.error(`Intel handler MQTT error: ${err}`)
})

process.on('SkdClose', () => { client.end(); client = null })

function MqttIntelHandlerAll(options) {
  intel.Handler.call(this, options)
}

util.inherits(MqttIntelHandlerAll, intel.Handler)

MqttIntelHandlerAll.prototype.emit = function(record) {
  if (client) {
    client.publish(logAllTopic, this.format(record))
  }
}

function MqttIntelHandlerError(options) {
  intel.Handler.call(this, options)
}

util.inherits(MqttIntelHandlerError, intel.Handler)

MqttIntelHandlerError.prototype.emit = function(record) {
  if (client) {
    client.publish(logErrorTopic, this.format(record))
  }
}

module.exports = { MqttIntelHandlerAll, MqttIntelHandlerError }
