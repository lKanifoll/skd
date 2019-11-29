/**
 * @module EventsHandlerImpl
 * @see EventsHandlerImpl
 */

const redis = require('redis')
const config = require('config')
const genUuid = require('uuid/v1')
const path = require('path')
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const EventsHandler = require(path.join(__dirname, './events-handler'))

/**
 * @class EventsHandlerImpl represents SKD event handler basic implementation
 * @alias EventsHandlerImpl
 */
class EventsHandlerImpl extends EventsHandler {

  /**
   * Create new EventsHandlerImpl object
   * @param {object} log - logger
   */
  constructor(log) {
    super()
    this.journalDb_ = redis.createClient(config.redis_journal)
    this.log_ = log

    this.journalDb_.on('error', err => { log.error(`Journal db error: ${err}`) })

    replicator.on(this.TYPE + 'Event', event => this.onReplica(event))
  }

  /**
   * Handle event replication
   * @param  {object} event - event data
   */
  onReplica(event) {
    this.recordEvent(event, event.type !== 'REQUEST', true)
  }

  /**
   * Record event to data base
   * @param  {object}  event                    - event data
   * @param  {boolean} [replaceExisting=true]   - replace event with the same UUID
   * @param  {Boolean} [fromReplica=false]      - event got from replication flag
   * @return {Promise}                     empty promise
   */
  async recordEvent(event, replaceExisting = false, fromReplica = false) {
    const type = this.TYPE
    event.uuid = event.uuid ? event.uuid : genUuid()
    if (!fromReplica) {
      replicator.replicate(type, event).catch(err => this.log_.error(`Error replicating ${type} event: ${err.message}`))
    }

    await new Promise(resolve => {
      const sha = LuaLoader.getScriptSha('event-create.lua')
      if (sha) {
        this.journalDb_.evalsha(sha, 1, event.uuid, type, JSON.stringify(event), replaceExisting ? 'r': '', (err, res) => {
          if (err) { this.log_.error(`Error creating ${type} event ${event.uuid} (${JSON.stringify(event)}): ${err}`); return }
          if (!res) { this.log_.warn(`${type} event ${event.uuid} already exists`); return }
          resolve()
        })
      } else {
        this.log_.error(`'event-create.lua' sha1 was not found`)
        resolve()
      }
    })
  }

  /**
   * Handle new event
   * @param  {object}  event - event data
   * @return {Promise}       empty promise
   */
  async handleEvent(event) {
    try {
      this.log_.verbose(`Got ${this.TYPE} event`)
      await this.recordEvent(event)
    } catch (err) {
      this.log_.error(`Error writing event to db: ${err.message}`)
    }
  }
}

module.exports = EventsHandlerImpl
