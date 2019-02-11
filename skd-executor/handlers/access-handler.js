const path = require('path')
const intel = require('intel')
const HandlerFactory = require(path.join(__dirname, './handler-factory'))

const log = intel.getLogger()

class AccessHandler {
  constructor(hwHandler) {
    this.hwHandler_ = hwHandler
  }

  onEvent(event) {
    if (event.type === 'ACCESS GRANTED') {
      log.info(`Opening access point ${event.access_point}`)
    } else {
      log.warn(`Permission denied on acces point ${event.access_point}`)
    }

    HandlerFactory.removeHandler(event.req_id)
  }
}

module.exports = AccessHandler
