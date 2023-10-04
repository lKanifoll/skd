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
const EVENT_TYPE_EXECUTE_TOKEN_ACCEPTED = 'EXECUTE_TOKEN_ACCEPTED'
const EVENT_TYPE_EXECUTE_TOKEN_REJECTED = 'EXECUTE_TOKEN_REJECTED'
const EVENT_TYPE_INTERNAL_MODIFY_DATA = 'INTERNAL_MODIFY_DATA'
const EVENT_TYPE_INTERNAL_MODIFY_TOKEN = 'INTERNAL_MODIFY_TOKEN'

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
   * @property {string} author_type   - event author type
   * @property {boolean} skipReplication   - if true skip replication to other controllers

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
  static get EVENT_TYPE_EXECUTE_TOKEN_ACCEPTED() { return EVENT_TYPE_EXECUTE_TOKEN_ACCEPTED }
  /**
   * @readonly
   * @type {string}
   */
  static get EVENT_TYPE_EXECUTE_TOKEN_REJECTED() { return EVENT_TYPE_EXECUTE_TOKEN_REJECTED }
  /**
   * @readonly
   * @type {string}
   */
  static get EVENT_TYPE_INTERNAL_MODIFY_DATA() { return EVENT_TYPE_INTERNAL_MODIFY_DATA }
  /**
   * @readonly
   * @type {string}
   */
  static get EVENT_TYPE_INTERNAL_MODIFY_TOKEN() { return EVENT_TYPE_INTERNAL_MODIFY_TOKEN }

  /**
   * Write event to MQTT bus
   * @param  {EventSender.EventParameters} params - event parameters
   */
  static sendEvent(params) {
    if (!params.author_type) { params.author_type = 'auth_users' }

    params.timestamp = Math.round(Date.now())
    params.tz_offset = process.env.TZ_OFFSET || 0
    switch(params.reason) {
      case EVENT_TYPE_CREATE:
      case EVENT_TYPE_DELETE:
      case EVENT_TYPE_MODIFY_DATA:
      case EVENT_TYPE_INTERNAL_MODIFY_DATA:
        params.type = 'DATA'
        break
      case EVENT_TYPE_MODIFY_TOKEN:
      case EVENT_TYPE_INTERNAL_MODIFY_TOKEN:
        params.type = 'ACCESS'
        break
      case EVENT_TYPE_EXECUTE_TOKEN_ACCEPTED:
      case EVENT_TYPE_EXECUTE_TOKEN_REJECTED:
        params.type = 'EXECUTE_TOKEN'
        break
    }
    const message = JSON.stringify(params)
    client.publish(topic, message, { qos: 2 }, err => {
      if (err) {
        log.error(`Error sending event "${message}" to MQTT server: ${err}`)
      }
    })
  }
}

module.exports = EventSender
