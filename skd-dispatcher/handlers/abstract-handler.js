const redis = require('redis')
const config = require('config')
const genUuid = require('uuid/v1')
const path = require('path')
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))

class AbstractHandler {
  constructor(log) {
    this.replica_ = redis.createClient(config.redis_replica)
    this.log_ = log

    this.replica_.on('error', err => { log.error(`Journal db replica error: ${err}`) })
  }

  async recordEvent(event) {
    event.uuid = genUuid()
    const type = this.TYPE

    await new Promise(resolve => {
      const sha = LuaLoader.getScriptSha('event-create.lua')
      if (sha) {
        this.replica_.evalsha(sha, 1, event.uuid, type, JSON.stringify(event), (err, res) => {
          if (err) { this.log_.error(`Error creating ${type} event ${event.uuid}: ${err}`); return }
          if (!res) { this.log_.error(`${type} event ${event.uuid} already exists`); return }
          resolve()
        })
      } else {
        this.log_.error(`'event-create.lua' sha1 was not found`)
        resolve()
      }
    })

    delete event.uuid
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
