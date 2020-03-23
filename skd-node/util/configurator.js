/**
 * Configurator module
 * @module util/configurator
 * @see Configurator
 */

const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')

const log = intel.getLogger('REST.CONFIGURATOR')
const setTopic = '/' + config.serial + config.config_set_topic
const replyTopic = '/' + config.serial + config.config_reply_topic

// Configure MQTT
const client = mqtt.connect(config.mqtt_server)
client.on('connect', () => {
  log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
  client.subscribe(replyTopic, err => {
    if (err) { log.error(`Error subscribing to topic "${replyTopic}": ${err}`) }
    else { log.info(`Successfully subscribed to config reply topic "${replyTopic}"`) }
  })
})
client.on('error', err => {
  log.error(`MQTT error: ${err}`)
})

// Sanely close MQTT connection
process.on('SkdClose', () => {
  client.end()
})

/**
 * @class Configurator represents system configurator
 * @alias Configurator
 */
class Configurator {
  constructor() {
    this.handlers_ = {}
  }

  sendRequest(request) {
    client.publish(setTopic, JSON.stringify(request), { qos: 2 })
  }

  addHandler(req_id, handler) {
    this.handlers_[req_id] = handler
  }

  removeHandler(req_id) {
    delete this.handlers_[req_id]
  }

  handleReply(reply) {
    const handler = this.handlers_[reply.req_id]
    if (handler) {
      handler(reply)
    }
  }
}

/**
 * Configurator singleton
 * @type {Configurator}
 */
const configurator = new Configurator()

client.on('message', (topic, message) => {
  if (topic === replyTopic) {
    try {
      log.verbose(`Got config reply message: ${message}`)
      const event = JSON.parse(message)
      if (event.type === 'IP ADDRESS CHANGED') {
        process.emit('CloseSkd')
      } else {
        configurator.handleReply(event)
      }
    } catch (err) {
      log.error(`Error parsing config reply message ${message}: ${err.message}`)
    }
  }
})

module.exports = configurator
