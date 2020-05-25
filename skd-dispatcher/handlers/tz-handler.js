const config = require('config')
const intel = require('intel')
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
   * @param {object} mqttClient - mqtt client handler
   */
  constructor(mqttClient) {
    this.client_ = mqttClient
    this.log_ = intel.getLogger('DISPATCHER.TZ_HANDLER')
    this.reqId_ = ''
    this.offset_ = process.env.TZ_OFFSET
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
        this.log_.debug(`Setting timezone offset: "${this.offset_}"`)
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
