const mqtt = require('mqtt')
const intel = require('intel')
const config = require('config')

const log = intel.getLogger('REST.MQTT_NODE_HANDLER')

const MqttAlertsHandler = require('./mqtt-alerts-handler')
const MqttFailureHandler = require('./mqtt-failure-handler')

class MqttHandler {
    constructor() {
        this.mqtt = mqtt.connect(config.mqtt_server)
        this.handlers = {
            [MqttAlertsHandler.topic]: MqttAlertsHandler,
            [MqttFailureHandler.topic]: MqttFailureHandler
        }
    }

    init() {
        this.initMQTTSubscribe()
        this.initMQTTMessageHandler()
    }

    initMQTTSubscribe() {
        this.mqtt.on('connect', () => {
            log.info('Successfully connected to MQTT server for Client ' + config.mqtt_server)
            Object.keys(this.handlers).forEach(handler => {
                this.mqtt.subscribe(handler, err => {
                    if (err) return log.error(`Error subscribing to logs: ${err.message}`)
                }, { qos: this.handlers[handler].qos || 2 })
            })
        })
    }

    initMQTTMessageHandler() {
        this.mqtt.on('message', async (topic, message) => {
            if(this.handlers[topic]) {
                message = JSON.parse(message.toString())
                const result = await this.handlers[topic].handle(message)
                if(result) this.sendMessage(result.topic, result.message, result.qos)
            }
        })
    }

    sendMessage(topic, message, qos) {
        this.mqtt.publish(topic, message, { qos: qos || 2 }, err => {
            if (err) { log.error(`Error publishing message ${message}: ${err}`) }
        })
    }
}

module.exports = MqttHandler