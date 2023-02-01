const intel = require('intel')
const path = require('path')
const EventsHandlerImpl = require(path.join(__dirname, './events-handler-impl'))

class HardwareEventsHandler extends EventsHandlerImpl {
  constructor() {
    super(intel.getLogger('DISPATCHER.EVENT.ACCESS'))
  }

  get TYPE() { return 'hardware' }

  async handleEvent(event) {
    event.skip_record_to_redis = true
    // 'Output is inactive' и 'Output is active' относятся к состоянию открытой или закрытой двери (для графплана)
    if (event.description === 'Output is inactive' || event.description === 'Output is active') event.is_device_event = true
    await this.recordEvent(event)
  }
}

module.exports = HardwareEventsHandler
