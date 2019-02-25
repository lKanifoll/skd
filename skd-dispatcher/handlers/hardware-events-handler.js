const intel = require('intel')
const path = require('path')
const AbstractHandler = require(path.join(__dirname, './abstract-handler'))

class HardwareEventsHandler extends AbstractHandler {
  constructor() {
    super(intel.getLogger('DISPATCHER.EVENT.ACCESS'))
  }

  get TYPE() { return 'hardware' }
}

module.exports = HardwareEventsHandler
