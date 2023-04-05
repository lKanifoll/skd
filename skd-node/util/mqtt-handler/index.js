const MQTT = require('mqtt')
const intel = require('intel')
const config = require('config')

const log = intel.getLogger('REST.MQTT_NODE_HANDLER')

const AlertsHandler = require('./alerts-handler')
const FailureHandler = require('./failure-handler')

const mqtt = MQTT.connect(config.mqtt_server)

mqtt.on('connect', () => {
    log.info(`Successfully MqttHandler connected to MQTT server ${config.mqtt_server}`)
})

class MqttHandler {
    static get events() {
        return {
            alerts: AlertsHandler,
            failure: FailureHandler
        }
    }

    static get event_list() { return Object.keys(MqttHandler.events) }

    static get topic_list() { return MqttHandler.event_list.map(event => MqttHandler.events[event].topic) }

    static get handler_list() { return MqttHandler.event_list.map(event => MqttHandler.events[event]) }

    static get topicHandler() {
        return MqttHandler.event_list.reduce((result, event) => {
            const topic = MqttHandler.events[event].topic
            result[topic] = MqttHandler.events[event]
            return result
        }, {})
    }

    static sendMessage(topic, message, qos) {
        if (topic.split('/')[0] === topic) topic = `/${config.serial}/events/${topic}`
        message = JSON.stringify(message)
        mqtt.publish(topic, message, { qos: qos || 2 }, err => {
            if (err) { log.error(`Error publishing message ${message}: ${err}`) }
        })
    }

    /**
     * MQTT Subscribe and Message methods
     */

    init() {
        this.mqttSubscribe()
        this.mqttMessageHandler()
    }

    mqttSubscribe() {
        mqtt.on('connect', () => {
            log.info('Successfully connected to MQTT server for Client ' + config.mqtt_server)
            MqttHandler.handler_list.forEach(handler => {
                mqtt.subscribe(handler.topic, err => {
                    if (err) return log.error(`Error subscribing to logs: ${err.message}`)
                }, { qos: handler.qos || 2 })
            })
        })
    }

    mqttMessageHandler() {
        mqtt.on('message', async (topic, message) => {
            const handler = MqttHandler.topicHandler[topic]
            message = JSON.parse(message.toString())
            if (handler) await handler.handle(message)
        })
    }
}

module.exports = MqttHandler