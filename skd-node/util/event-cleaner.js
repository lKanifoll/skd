/**
 * Events cleanup utility, exports EventCleaner class
 * @module util/event-cleaner
 * @see EventCleaner
 */

const intel = require('intel')
const path = require('path')
const AuditEvent = require(path.join(__dirname, '../nosql/audit-event'))

const log = intel.getLogger('SERVER.EVENT_CLEANER')

/**
 * @class EventCleaner implements old events cleanup mechanism
 * @alias EventCleaner
 */
class EventCleaner {
  constructor() {
    /** Timer id */
    this.timer_ = null
  }

  /**
   * Setup event cleanup scheduler
   */
  armCleanupTimer() {
    if (this.timer_ !== null) {
      clearInterval(this.timer_)
    }

    this.timer_ = setInterval(() => { this.cleanupEvents() }, 3600000)
  }

  /**
   * Stop event cleanup scheduler
   */
  disarmCleanupTimer() {
    if (this.timer_ !== null) {
      clearInterval(this.timer_)
      this.timer_ = null
    }
  }

  /**
   * Asynchronously cleanup old events
   */
  cleanupEvents() {
    log.info('Cleaning old events')
    const to = new Date()
    to.setMonth(to.getMonth() - 2)
    AuditEvent.deleteByTimeInterval(Math.round(new Date(0)/1000), Math.round(to/1000))
      .then(count => {
        log.info(`Successfully deleted ${count} events older than ${to.toLocaleString()}`)
      })
      .catch(err => {
        log.error(`Error deleting events older than ${to.toLocaleString()}: ${err.message}`)
      })
  }
}

module.exports = new EventCleaner()
