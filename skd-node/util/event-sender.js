/**
 * Event sender module
 * @module util/event-sender
 */

const mqtt = require('mqtt')
const intel = require('intel')
const config = require('config')

const log = intel.getLogger('SERVER.MQTT')
const client = mqtt.connect(config.mqtt_server)
const topic = '/' + config.serial + config.events_topic

// Configure MQTT client
client.on('connect', () => {
  log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
})
client.on('error', err => {
  log.error(`Bus error: ${err}`)
})

// Sanely close redis connection
process.on('SkdClose', () => {
  client.end()
})

const EVENT_TYPE_CREATE = 'CREATE'
const EVENT_TYPE_MODIFY_DATA = 'MODIFY_DATA'
const EVENT_TYPE_MODIFY_TOKEN = 'MODIFY_TOKEN'
const EVENT_TYPE_DELETE = 'DELETE'
const EVENT_TYPE_EXECUTE = 'EXECUTE'

/**
 * @class EventSender represents event sending utility for MQTT system bus
 * @alias EventSender
 */
class EventSender {
  /**
   * @typedef EventSender.EventParameters
   * @type {object}
   * @property {string} type          - event type
   * @property {string} object_type   - event object type
   * @property {string} object_id     - event object id
   * @property {string} object_name   - event object short description
   * @property {string} author_id     - event author id
   * @property {string} author_name   - event author name
   */

  /**
   * @readonly
   * @type {string}
   */
  static get EVENT_TYPE_CREATE() { return EVENT_TYPE_CREATE }
  /**
   * @readonly
   * @type {string}
   */
  static get EVENT_TYPE_MODIFY_DATA() { return EVENT_TYPE_MODIFY_DATA }
  /**
   * @readonly
   * @type {string}
   */
  static get EVENT_TYPE_MODIFY_TOKEN() { return EVENT_TYPE_MODIFY_TOKEN }
  /**
   * @readonly
   * @type {string}
   */
  static get EVENT_TYPE_DELETE() { return EVENT_TYPE_DELETE }
  /**
  * @readonly
  * @type {string}
  */
  static get EVENT_TYPE_EXECUTE() { return EVENT_TYPE_EXECUTE }

  /**
   * Write event to MQTT bus
   * @param  {EventSender.EventParameters} params - event parameters
   */
  static sendEvent(params) {
    params.timestamp = Math.round(new Date().getTime())
    switch(params.reason) {
      case EVENT_TYPE_CREATE:
      case EVENT_TYPE_DELETE:
      case EVENT_TYPE_MODIFY_DATA:
        params.type = 'DATA'
        break
      case EVENT_TYPE_MODIFY_TOKEN:
        params.type = 'ACCESS'
        break
      case EVENT_TYPE_EXECUTE:
        params.type = 'EXECUTE'
        break
    }
    const message = JSON.stringify(params)
    client.publish(topic, message, {qos: 2 }, err => {
      if (err) {
        log.error(`Error sending event "${message}" to MQTT server: ${err}`)
      }
    })
  }
}

module.exports = EventSender
