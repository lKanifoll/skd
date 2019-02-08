const path = require('path')

class AccessHandler {
  constructor(hwHandler) {
    this.hwHandler_ = hwHandler
  }

  onEvent(event) {
    if (event.type === 'ACCESS GRANTED') {
      log.debug(`Opening access point ${event.access_point}`)
    } else {
      log.warn(`Permission denied on acces point ${event.access_point}`)
    }
  }
}

module.exports = AccessHandler
