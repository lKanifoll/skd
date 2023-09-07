/**
 * Sends pings and watches other controllers availability
 * by listening to their pings
 * @module util/pinger
 * @see Pinger
 */

const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')
const path = require('path')
const Notifier = require(path.join(__dirname, './notifier'))
const configurator = require(path.join(__dirname, './configurator'))
const dbManager = require(path.join(__dirname, './redis-manager'))

const log = intel.getLogger('REST.PINGER')
const db = dbManager.createConnection(config.redis_replica_queue, log)

const client = mqtt.connect(config.mqtt_server)
client.on('error', err => log.error(`Error connecting to MQTT: ${err}`))
client.on('connect', () => {
  client.subscribe(config.replica_ping, err => {
    if (err) { log.error(`Error connecting to ping channel ${config.replica_ping}: ${err.message}`) }
  })
})

/**
 * @class Pinger represents controllers availability watcher. Singleton
 * @alias Pinger
 */
class Pinger {
  #members_ = {}
  #timer_ = null

  /**
   * Create new pinger instance
   */
  constructor() {
    client.on('message', (_topic, message) => this.onPing(message))
    this.onCheckTimeout()
  }

  /**
   * Check if specified controller available
   * @param  {string}  serial - controller serial
   * @return {Boolean}        controller availability flag
   */
  isAvailable(serial) { return serial in this.#members_ }

  updateLicenceStatus(serial, licence) {
    db.lrange('vpn_members', 0, -1, (err, res) => {
      if (err) { return log.error(`Error reading vpn member list: ${err}`) }

      // Not a vpn member -> remove licence information
      if (!res.some(member => member === serial)) {
        db.hdel('vpn_members_licence', serial)
        return
      }

      db.hset('vpn_members_licence', serial, licence ? licence : 'BASIC', err => {
        if (err) { log.error(`Error recording vpn member licence: ${err}`)}
      })
    })

  }

  /**
   * Handle ping from other controllers
   * @param  {string} message - MQTT ping message
   */
  onPing(message) {
    try {
      const ping = JSON.parse(message)
      if (ping.type !== 'PING') { return log.warn(`Unexpected ping message: ${message}`) }
      if (ping.controller === config.serial) { return } // Skip ourselves
      if (!(ping.controller in this.#members_)) { Notifier.notify(Notifier.INFO, `Связь с контроллером ${ping.controller} установлена`, Notifier.SRC_NETWORK, 'Ping сервис', Notifier.ERR_CTL_CONNECTION_LOST, {
        object_uuid: ping.controller
      }) }
      this.#members_[ping.controller] = Date.now()
      this.updateLicenceStatus(ping.controller, ping.licence)
    } catch (err) {
      log.error(`Error handling ping command (${message}): ${err.message}`)
    }
  }

  /**
   * Send ping
   */
  sendPing() {
    client.publish(config.replica_ping, JSON.stringify({
      type: 'PING',
      controller: config.serial,
      licence: configurator.is_basic_licence ? 'BASIC' : 'ENTERPRISE'
    }), { qos: 2 })
  }

  /**
   * Update controllers availability statuses
   */
  onCheckTimeout() {
    this.sendPing()

    // Check availability
    const now = Date.now()
    Object.keys(this.#members_).forEach(key => {
      if (now - this.#members_[key] > 60000) {
        log.warn(`No ping from ${key} for too long! Marking as absent!`)
        delete this.#members_[key]
        Notifier.notify(Notifier.ALERT, `Связь с контроллером ${key} потеряна`, Notifier.SRC_NETWORK, 'Ping сервис', Notifier.ERR_CTL_CONNECTION_LOST, {
          object_uuid: key
        })
      }
    })

    const interval = 10000 + Math.floor(Math.random()*10000)
    this.#timer_ = setTimeout(() => this.onCheckTimeout(), interval)
  }

  /**
   * Cleanup pinger resources
   */
  release() {
    clearTimeout(this.#timer_)
    this.#timer_ = null
  }
}

const pinger = new Pinger()
process.on('SkdClose', () => {
  client.end()
  pinger.release()
})

module.exports = pinger
