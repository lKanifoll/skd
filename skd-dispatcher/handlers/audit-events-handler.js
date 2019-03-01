const intel = require('intel')
const path = require('path')
const AbstractHandler = require(path.join(__dirname, './abstract-handler'))

class AuditEventsHandler extends AbstractHandler {
  constructor() {
    super(intel.getLogger('DISPATCHER.EVENT.AUDIT'))
  }

  get TYPE() { return 'audit' }
}

module.exports = AuditEventsHandler
