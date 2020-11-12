const path = require('path')
const intel = require('intel')
const EventsHandlerImpl = require(path.join(__dirname, './events-handler-impl'))

class NotificationEventsHandler extends EventsHandlerImpl {
  constructor() {
    super(intel.getLogger('DISPATCHER.EVENT.NOTIFICATION'))
  }

  get TYPE() { return 'notification' }

  /**
   * Record event to data base
   * @param  {object}  event                    - event data
   * @param  {boolean} [replaceExisting=true]   - replace event with the same UUID
   * @param  {boolean} [skipReplication=false]  - event got from replication flag
   * @return {Promise}                     empty promise
   */
  async recordEvent(event, replaceExisting = false, skipReplication = false) {
    // Skip replicating connection errors
    if (event.error_code === 2001) { skipReplication = true }

    return super.recordEvent(event, replaceExisting, skipReplication)
  }
}

module.exports = NotificationEventsHandler
