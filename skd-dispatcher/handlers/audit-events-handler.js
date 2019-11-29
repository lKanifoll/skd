const intel = require('intel')
const path = require('path')
const EventsHandlerImpl = require(path.join(__dirname, './events-handler-impl'))

class AuditEventsHandler extends EventsHandlerImpl {
  constructor() {
    super(intel.getLogger('DISPATCHER.EVENT.AUDIT'))
  }

  get TYPE() { return 'audit' }
}

module.exports = AuditEventsHandler
