const intel = require('intel')
const path = require('path')
const EventsHandlerImpl = require(path.join(__dirname, './events-handler-impl'))

class HardwareEventsHandler extends EventsHandlerImpl {
  constructor() {
    super(intel.getLogger('DISPATCHER.EVENT.ACCESS'))
  }

  get TYPE() { return 'hardware' }
}

module.exports = HardwareEventsHandler
