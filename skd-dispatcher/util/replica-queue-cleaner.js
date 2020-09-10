const intel = require('intel')
const path = require('path')
const redis = require('redis')
const config = require('config')
const LuaLoader = require(path.join(__dirname, './lua-loader'))

const log = intel.getLogger('DISPATCHER.REPLICA_QUEUE_CLEANER')

const MAX_EVENTS = config.replication_cleanup_max_events || 300

class ReplicaQueueCleaner {
  constructor() {
    this.script_ = LuaLoader.getScriptSha('check-n-clean-replica-queue.lua')
    if (!this.script_) { log.error('Error getting cleanup script') }
  }

  async startCleanup() {
    if (!this.script_) { return }

    const db = redis.createClient(config.redis_journal)
    db.on('error', err => log.error(`Redis error: ${err}`))

    for (let idx = 0;;) {
      const stop = idx + MAX_EVENTS
      try {
        log.debug(`Checking events in replica queue to cleanup from ${idx} to ${stop}`)
        const res = await this.execScript(db, idx, stop)
        if (res.checked === 0) { break }
        if (res.removed) { log.info(`Removed ${res.removed} unnecessary events from replication queue`) }        
        idx += MAX_EVENTS - res.removed
      } catch (err) {
        log.error(`Error checking events from ${idx} to ${stop}`)
        break
      }
    }

    db.quit()
  }

  execScript(db, start, end) {
    return new Promise((resolve, reject) => {
      db.evalsha(this.script_, 2, start, end, (err, res) => {
        if (err) { reject(new Error(`Error executing cleanup script: ${err}`)) }
        resolve({ checked: res[0], removed: res[1] })
      })
    })
  }
}

module.exports = ReplicaQueueCleaner
