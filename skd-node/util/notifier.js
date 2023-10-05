/**
 * Sends notification events
 * @module util/notifier
 * @see Notifier
 */

const mqtt = require('mqtt')
const config = require('config')
const { v1: genUuid } = require('uuid')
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

  /**
   * @typedef Notification.SourceType
   * @type {string}
   */

  /** @type {Notification.Type} */
  static get INFO() { return 'INFO' }
  /** @type {Notification.Type} */
  static get WARN() { return 'WARN' }
  /** @type {Notification.Type} */
  static get ALERT() { return 'ALERT' }

  /** @type {Notification.SourceType} */
  static get SRC_SERVICE() { return 'SERVICE' }
  /** @type {Notification.SourceType} */
  static get SRC_NETWORK() { return 'NETWORK' }
  /** @type {Notification.SourceType} */
  static get SRC_STAFF() { return 'STAFF' }
  /** @type {Notification.SourceType} */
  static get SRC_VISITOR() { return 'VISITOR' }

  /** @type {number} */
  static get ERR_CTL_CONNECTION_LOST() { return 2001 }
  /** @type {number} */
  static get ERR_SYNC_MASTER() { return 2002 }
  /** @type {number} */
  static get ERR_SYNC_SLAVE() { return 2003 }
  /** @type {number} */
  static get ERR_SYNC_MASTER_STOPPED() { return 2004 }
  /** @type {number} */
  static get ERR_SYNC_SLAVE_STOPPED() { return 2005 }

  /** @type {number} */
  static get ERR_FIRMWARE_UPDATE() { return 3001 }
  /** @type {number} */
  static get ERR_OSDP_UPDATE() { return 3002 }

  /**
   * Send new notification
   * @param  {Notification.Type} type
   * @param  {string} reason                      - notification description
   * @param  {Notification.SourceType} sourceType - source type
   * @param  {string} source                      - event source
   * @param  {number} [errorCode]                 - error code
   * @param  {object}                             - extends object
   */
  static notify(type, reason, sourceType, source, errorCode, extendsObject = {}) {
    const event = Object.assign({
      uuid: genUuid(),
      timestamp: Date.now(),
      tz_offset: process.env.TZ_OFFSET || 0,
      type,
      reason,
      controller: config.serial,
      source_type: sourceType,
      source
    }, extendsObject)

    if (errorCode) { event.error_code = errorCode }

    client.publish(NOTIFY_TOPIC, JSON.stringify(event), { qos: 2 })
  }
}

module.exports = Notifier
