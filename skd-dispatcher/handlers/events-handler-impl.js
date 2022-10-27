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
   * @param  {boolean} [replaceExisting=false]   - replace event with the same UUID
   * @param  {boolean} [skipReplication=false]  - event got from replication flag
   * @return {Promise}                     empty promise
   */
  async recordEvent(event, replaceExisting = false, skipReplication = false) {

    const type = this.TYPE
    event.uuid = event.uuid ? event.uuid : genUuid()

    // Отправляет сообщения в журнал событий о "закрытии двери" только при взломе точки прохода
    if(event.isAlert && !event.error_code) skipReplication = true

    if (!skipReplication) this.replicateEvent(type, event)

    // Если событие в NodeRed содержит свойство isAlert с положительным значением, создаем событие тревоги
    // В дальнейшем значение свойства isAlert можно использовать для маштабирования функцонала по разделению типа тревог
    if (event.isAlert) this.publishAlertEvent(event)

    if(this.skipRecordDoorCloseEvent(event)) return

    return await new Promise(resolve => {
      const sha = LuaLoader.getScriptSha('event-create.lua')
      if (sha) {
        this.journalDb_.evalsha(sha, 1, event.uuid, type, JSON.stringify(event), replaceExisting ? 'r': '', (err, res) => {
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
   * @param  {string}  type - event type
   * @param  {object}  event - event data
   */
  replicateEvent(type, event) {
    replicator.replicate(type, event).catch(err => this.log_.error(`Error replicating ${type} event: ${err.message}`))
  }

  /**
   * Skip door close event
   * @param  {object}  event - event data
   */
  skipRecordDoorCloseEvent(event) {
    // Относится к "Односторонней" и "Двусторонней" точках прохода
    // Если в NodeRed в файле "Оповещение" тип INFO без error_code, то это срабатывание реле на то, что дверь закрылась
    // которая не несет смысловой нагрузки для БД и будет его засорять, но важна, как команда по SSE для поддержания актуальности состояния точки тревоги через this.publishAlertEvent
    if(event.type === 'INFO' && !event.error_code) return true
  }

  /**
   * Create alert event
   * @param  {object}  event - event data
   */
  publishAlertEvent(event) {
    delete event.isAlert // Удаляем isAlert, чтобы избежать рекурсии в recordEvent

    const topic = `/${config.serial}${config.alerts_events_topic}`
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
