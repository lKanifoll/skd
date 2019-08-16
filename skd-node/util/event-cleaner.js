/**
 * Events cleanup utility, exports EventCleaner class
 * @module util/event-cleaner
 * @see EventCleaner
 */

const intel = require('intel')
const path = require('path')
const AuditEvent = require(path.join(__dirname, '../nosql/audit-event'))
const AccessEvent = require(path.join(__dirname, '../nosql/access-event'))
const redis = require('redis')
const config = require('config')

const log = intel.getLogger('SERVER.EVENT_CLEANER')
const maxSize = config.max_db_size_mb * 1024 * 1024

/**
 * @class EventCleaner implements old events cleanup mechanism
 * @alias EventCleaner
 */
class EventCleaner {
  constructor() {
    /** Timer id */
    this.timer_ = null
    this.db_ = null
  }

  /**
   * Setup event cleanup scheduler
   */
  armCleanupTimer() {
    this.db_ = redis.createClient(config.redis_main)
    this.db_.on('error', err => log.error(`Redis error: ${err}`))

    if (this.timer_ !== null) {
      clearInterval(this.timer_)
    }

    this.timer_ = setInterval(() => {
      try {
        this.cleanupEvents()
      } catch (err) {
        log.error(`Error cleaning up events: ${err.message}`)
      }
    }, 600000)
  }

  /**
   * Stop event cleanup scheduler
   */
  disarmCleanupTimer() {
    if (this.timer_ !== null) {
      clearInterval(this.timer_)
      this.timer_ = null
    }
    if (this.db_) {
      this.db_.quit()
      this.db_ = null
    }
  }

  /**
   * Get database size
   * @return {Promise<number>} promise with db size
   */
  getDbSize() {
    return new Promise((resolve, reject) => {
      this.db_.info('memory', (err, res) => {
        if (err) { return reject(new Error(`Error reading used memory size from db: ${err}`)) }

        const start = res.indexOf('used_memory:') + 12
        const end = res.indexOf('\r\n', start)
        const num = res.substr(start, end - start)
        const size = parseInt(num, 10)

        if (Number.isNaN(size)) {
          return reject(new Error(`Error parsing "${num}" as number`))
        }

        resolve()
      })
    })
  }

  /**
   * Asynchronously cleanup old events
   */
  async cleanupEvents() {
    // Check memory size
    const size = await this.getDbSize()
    if (size < maxSize) { return }

    log.info(`Db reached size ${size} bytes (max size ${maxSize} bytes). Cleaning old events`)
    const to = new Date()
    to.setMonth(to.getMonth() - 2)
    const count = await AuditEvent.deleteByTimeInterval(0, to.getTime())
    log.info(`Successfully deleted ${count} events older than ${to.toLocaleString()}`)
  }
}

module.exports = new EventCleaner()
