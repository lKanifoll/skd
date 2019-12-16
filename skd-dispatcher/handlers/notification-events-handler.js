const path = require('path')
const intel = require('intel')
const EventsHandlerImpl = require(path.join(__dirname, './events-handler-impl'))

class NotificationEventsHandler extends EventsHandlerImpl {
  constructor() {
    super(intel.getLogger('DISPATCHER.EVENT.NOTIFICATION'))
  }

  get TYPE() { return 'notification' }
}

module.exports = NotificationEventsHandler
