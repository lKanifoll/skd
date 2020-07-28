/**
 * RedisManager module
 * @module util/redis-manager
 * @see RedisManager
 */

const redis = require('redis')

/**
 * @class RedisManager represents redis connections manager. Singletone
 * @alias RedisManager
 */
class RedisManager {

  /**
   * Create new instance of Redis manager
   */
  constructor() {
    this.conns_ = []
  }

  /**
   * Create new Redis connection
   * @param  {object} options - redis connection configuration
   * @param  {object} log     - logger
   * @return {object}         redis connection
   */
  createConnection(options, log) {
    const db = redis.createClient(options)
    this.conns_.push(db)
    db.on('error', err => log.critical(`Redis error: ${err}`))

    return db
  }

  /**
   * Close db connections
   */
  cleanup() {
    this.conns_.forEach(db => db.quit())
    this.conns_ = []
  }
}
const manager = new RedisManager()

// Sanely close redis connections
process.on('SkdClose', manager.cleanup.bind(manager))

module.exports = manager
