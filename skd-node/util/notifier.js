/**
 * Sends notification events
 * @module util/notifier
 * @see Notifier
 */

const mqtt = require('mqtt')
const config = require('config')
const genUuid = require('uuid/v1')
const intel = require('intel')

const NOTIFY_TOPIC = '/' + config.serial + config.notification_events_topic

const log = intel.getLogger('REST.NOTIFIER')
const client = mqtt.connect(config.mqtt_server)
client.on('error', err => log.error(`MQTT connection error: ${err.message}`))

process.on('SkdClose', () => client.end())

/**
 * @class Notifier represents notification events generator
 * @alias Notifier
 */
class Notifier {

  /**
   * @typedef Notification.Type
   * @type {string}
   */

  /** @type Notification.Type */
  static get INFO() { return 'INFO' }
  /** @type Notification.Type */
  static get WARN() { return 'WARN' }
  /** @type Notification.Type */
  static get ALERT() { return 'ALERT' }

  /**
   * Send new notification
   * @param  {Notification.Type} type
   * @param  {string} reason - notification description
   * @param  {string} source - event source
   */
  static notify(type, reason, source) {
    const event = {
      uuid: genUuid(),
      timestamp: Date.now(),
      type,
      reason,
      controller: config.serial,
      source_type: 'NETWORK',
      source
    }

    client.publish(NOTIFY_TOPIC, JSON.stringify(event), { qos: 2 })
  }
}

module.exports = Notifier
