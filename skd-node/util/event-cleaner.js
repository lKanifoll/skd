/**
 * Events cleanup utility, exports EventCleaner class
 * @module util/event-cleaner
 * @see EventCleaner
 */

const intel = require('intel')
const path = require('path')
const redis = require('redis')
const config = require('config')
const LuaLoader = require(path.join(__dirname, './lua-loader'))

const log = intel.getLogger('REST.EVENT_CLEANER')
const MAX_SIZE = config.max_db_size_mb * 1024 * 1024
const TIMEOUT = config.events_cleanup_timeout_min * 60000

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

    this.timer_ = setInterval(async () => {
      try {
        await this.cleanupEvents()
      } catch (err) {
        log.error(`Error cleaning up events: ${err.message}`)
      }
    }, TIMEOUT)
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
        const size = Number.parseInt(num, 10)

        if (Number.isNaN(size)) {
          return reject(new Error(`Error parsing "${num}" as number`))
        }

        resolve(size)
      })
    })
  }

  /**
   * Cleanup left slave events
   * @param  {string}  type        - event type
   * @param  {string|number}  time - timestamp to delete earlier events
   * @return {Promise<number>}      amount of deleted events
   */
  async cleanupSlaveEvents(type, time) {
    if (!type || !time) { return 0 }

    const sha = LuaLoader.getScriptSha('event/cleanup-slave.lua')
    if (!sha) { throw `Script "/event/cleanup-slave.lua" not loaded!` }

    let deleted = 0
    for (;;) {
      const count = await new Promise((resolve, reject) => {
        this.db_.evalsha(sha, 3, type, time, config.events_cleanup_count*2, (err, res) => {
          if (err) { return reject(new Error(`Error executing ${type} slave cleanup script: ${err}`)) }
          resolve(res)
        })
      })
      let number = Number.parseInt(count, 10)
      deleted += number

      if (number < config.events_cleanup_count*2) { return deleted }
    }
  }

  /**
   * Asynchronously cleanup old events
   */
  async cleanupEvents() {
    for(;;) {
      // Check memory size
      const size = await this.getDbSize()
      if (size < MAX_SIZE) { return }

      log.info(`Db reached size ${size} bytes (max size ${MAX_SIZE} bytes). Cleaning old events`)

      const sha = LuaLoader.getScriptSha('event/cleanup.lua')
      if (!sha) { throw `Script "/event/cleanup.lua" not loaded!` }

      const [count, slave1, slave2, time] = await new Promise((resolve, reject) => {
        this.db_.evalsha(sha, 1, config.events_cleanup_count, (err, res) => {
          if (err) { return reject(new Error(`Error executing cleanup script: ${err}`)) }
          resolve(res)
        })
      })

      let deleted = Number.parseInt(count, 10)
      deleted += await this.cleanupSlaveEvents(slave1, time)
      deleted += await this.cleanupSlaveEvents(slave2, time)

      log.info(`Successfully deleted ${deleted} events`)

      if (parseInt(count, 10) === 0) { return }
    }
  }
}

module.exports = new EventCleaner()
