const path = require('path')
const config = require('config')
const AccessEventsHandler = require(path.join(__dirname, './access-events-handler'))


/**
 * @class CheckAccessHandler implements handler for access events
 * @extends EventsHandlerImpl
 * @alias CheckAccessHandler
 */
class CheckAccessHandler extends AccessEventsHandler {

  /** @type {string} */
  get TYPE() { return 'check-access' } // Not used anywhere. Needed to save the interface

  onReplica() {} // Not used anywhere. Needed to save the interface

  async handleEvent(event) {
    if (event.privilege) {
      event.card_privilege = event.privilege
      delete event.card_code
      delete event.privilege
    }

    if (event.card_code) {
      delete event.privilege
    }

    const accessPoint = await super.readAccessPoint(event.access_point_uuid)
    const response = await super.checkHasAccess(event, accessPoint)
    response.event_uuid = event.event_uuid

    this.mqttClient_.publish('/' + config.serial + '/check_access/response', JSON.stringify(response), { qos: 2 })
  }
}

module.exports = CheckAccessHandler
