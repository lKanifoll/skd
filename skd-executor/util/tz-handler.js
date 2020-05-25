const config = require('config')
const intel = require('intel')
const mqtt = require('mqtt')
const { DateTime } = require('luxon')

/**
 * @class TzHandler implements timezone configuration setting handler
 * @alias Tzhandler
 */
class TzHandler {

  /**
   * Get handler related topics
   * @static
   * @type {[string]}
   */
  static get TOPICS() { return [
    '/' + config.serial + config.config_set_topic,
    '/' + config.serial + config.config_reply_topic
  ]}

  /**
   * Create new TZ handler instance
   */
  constructor() {
    this.log_ = intel.getLogger('EXECUTOR.TZ_HANDLER')
    this.reqId_ = ''
    this.offset_ = process.env.TZ_OFFSET
    this.client_ = null
  }

  /**
   * Start handling TZ settings
   */
  start() {
    // Configure mqtt client
    this.client_ = mqtt.connect(config.mqtt_server)
    this.client_.on('error', err => this.log_.error(`MQTT error: ${err.message}`))
    this.client_.on('connect', () => {
      this.log_.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
      this.client_.subscribe(TzHandler.TOPICS, { qos: 2 }, err => {
        if (err) { return this.log_.error(`Error subscribing to topics: ${JSON.stringify(TzHandler.TOPICS)}`) }
      })
    })
    this.client_.on('message', (_topic, message) => {
      try {
        this.handleEvent(JSON.parse(message))
      } catch (err) {
        this.log_.error(`Error parsing configuration event (${message}): ${err.message}`)
      }
    })
  }

  /**
   * Handle date/time configuration setting request/response
   * @param  {object} event - config req/res
   */
  handleEvent(event) {
    if (event.type !== 'DATE/TIME') {
      return
    }

    if ('success' in event) {
      // Response
      if (event.success && this.reqId_ === event.req_id) {
        process.env.TZ_OFFSET = this.offset_
        this.log_.debug(`Setting timezone offset to "${this.offset_}"`)
      }
    } else {
      // Request
      this.reqId_ = event.req_id
      this.offset_ = DateTime.local().setZone(event.timezone).offset
      this.log_.debug(`Got timezone "${event.timezone}" setting request ${event.req_id}`)
    }
  }
}

module.exports = TzHandler
