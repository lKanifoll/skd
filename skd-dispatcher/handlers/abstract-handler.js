const redis = require('redis')
const config = require('config')
const genUuid = require('uuid/v1')

class AbstractHandler {
  constructor(log) {
    this.journalDb_ = redis.createClient(config.redis_journal)
    this.log_ = log

    this.journalDb_.on('error', err => { log.error(`Journal db error: ${err}`) })
  }

  recordEvent(event) {
    event.uuid = genUuid()
    const multi = this.journalDb_.multi()
    const type = this.TYPE

    multi.hmset(`${type}_event:${event.uuid}`, event, err => {
      if (err) { this.log_.error(`Error recording journal event data: ${err}`) }
    })
    multi.zadd(type, parseInt(event.timestamp), event.uuid, err => {
      if (err) { this.log_.error(`Error adding ${type} event to search list: ${err}`) }
    })

    delete event.uuid
    return new Promise(resolve => {
      multi.exec((err, results) => {
        if (err) {
          this.log_.error(`Error recording ${type} event ${JSON.stringify(event)} to journal: ${err}`)
          resolve()
          return
        }

        for (let res of results) {
          if (res instanceof redis.RedisError) {
            this.log_.error(`Error recording ${type} event ${JSON.stringify(event)} to journal: ${res}`)
          }
        }

        resolve()
      })
    })
  }

  async handleEvent(event) {
    try {
      this.log_.verbose(`Got ${this.TYPE} event`)
      await this.recordEvent(event)
    } catch (err) {
      this.log_.error(`Error writing event to db: ${err}`)
    }
  }
}

module.exports = AbstractHandler
