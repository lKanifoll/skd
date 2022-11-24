/**
 * @module EventsHandlerImpl
 * @see EventsHandlerImpl
 */

const redis = require('redis')
const config = require('config')
const genUuid = require('uuid/v1')
const mqtt = require('mqtt')
const LuaLoader = require('../util/lua-loader')
const replicator = require('../util/replicator')
const EventsHandler = require('./events-handler')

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
    this.mqtt = mqtt.connect(config.mqtt_server)
    this.log_ = log

    this.journalDb_.on('error', err => { log.error(`Journal db error: ${err}`) })

    replicator.on(this.TYPE + 'Event', cmd => this.onReplica(cmd))
  }

  /** @type {string} */
  get TYPE() { return '' }

  /**
   * Handle event replication
   * @param  {object} cmd - event data
   */
  async onReplica(cmd) {
    const success = await this.recordEvent(cmd.event, cmd.event.type !== 'REQUEST', true)
    if (success) { replicator.sendReplicaReply(cmd) }
  }

  /**
   * Record event to data base
   * @param  {object}  event                    - event data
   * @param  {boolean} [replaceExistingEvent=false]   - replace event with the same UUID
   * @param  {boolean} [skipReplication=false]  - event got from replication flag
   * @return {Promise}                     empty promise
   */
  async recordEvent(event, replaceExistingEvent = false, skipReplication = false) {

    const type = this.TYPE
    event.uuid = event.uuid ? event.uuid : genUuid()

    if(event.isAlert) { this.publishAlertsForFrontEnd(event) }

    if (!skipReplication) this.replicateEventToAllControllers(event, type)

    // Если это обычное событие закрытия двери без тревоги, то мы его игнорируем
    if(this.checkCloseDoorEvent(event)) return

    // Если событие в NodeRed содержит свойство isAlert с положительным значением, создаем событие тревоги
    // В дальнейшем значение свойства isAlert можно использовать для маштабирования функцонала по разделению типа тревог
    if (event.isAlert) this.createAlertEvent(event)

    return await this.recordEventToRedis(event, type, replaceExistingEvent)
  }

  /**
   * Record event
   * @param  {object}  event - event data
   * @param  {string}  type - event type
   * @param  {boolean}  [replaceExistingEvent=false] - replace event with the same UUID
   */
  recordEventToRedis(event, type, replaceExistingEvent) {
    return new Promise(resolve => {
      const sha = LuaLoader.getScriptSha('event-create.lua')
      if (sha) {
        this.journalDb_.evalsha(sha, 1, event.uuid, type, JSON.stringify(event), replaceExistingEvent ? 'r': '', (err, res) => {
          if (err) { this.log_.error(`Error creating ${type} event ${event.uuid} (${JSON.stringify(event)}): ${err}`); return resolve(false) }
          if (!res) { this.log_.warn(`${type} event ${event.uuid} already exists`) }
          resolve(true)
        })
      } else {
        this.log_.error(`'event-create.lua' sha1 was not found`)
        resolve(false)
      }
    })
  }

  /**
   * Resend event for all controllers
   * @param  {object}  event - event data
   */
  checkCloseDoorEvent(event) {
    if(event.isAlert && !event.error_code) return true
  }

  /**
   * Resend event for all controllers
   * @param  {object}  event - event data
   * @param  {string}  type - event type
   */
  replicateEventToAllControllers(event, type) {
    replicator.replicate(type, event).catch(err => this.log_.error(`Error replicating ${type} event: ${err.message}`))
  }

  /**
   * Create alert event
   * @param  {object}  event - event data
   */
  createAlertEvent(event) {
    delete event.isAlert // Удаляем isAlert, чтобы избежать рекурсии в recordEvent

    const topic = `/${config.serial}${config.alerts_events_topic}`
    const message = JSON.stringify(event)

    this.mqtt.publish(topic, message, { qos: 2 }, err => {
      if (err) { this.log_.error(`Error publishing message ${JSON.stringify(event)}: ${err}`) }
    })
  }

  publishAlertsForFrontEnd(event) {
    const topic = `/${config.serial}/client_alerts`
    const message = JSON.stringify(event)

    this.mqtt.publish(topic, message, { qos: 2 }, err => {
      if (err) { this.log_.error(`Error publishing message ${JSON.stringify(event)}: ${err}`) }
    })
  }

  /**
   * Delete event in data base
   * @param  {string}  uuid - event uuid
   * @return {Promise}        empty promise
   */
  async deleteEvent(uuid) {
    return await new Promise(resolve => {
      const sha = LuaLoader.getScriptSha('event-delete.lua')
      if (sha) {
        this.journalDb_.evalsha(sha, 1, uuid, this.TYPE, (err, res) => {
          if (err) {
            this.log_.error(`Error deleting ${this.TYPE} event ${uuid}: ${err}`);
            return resolve(false)
          }
          if (!res) {
            this.log_.warn(`${this.TYPE} event ${uuid} already deleted`)
          }
          resolve(true)
        })
      } else {
        this.log_.error(`'event-delete.lua' sha1 was not found`)
        resolve(false)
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
