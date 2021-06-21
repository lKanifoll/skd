/**
 * Events replication mechanism main controller. Singleton
 * @module util/replicator
 * @see Replicator
 */

const mqtt = require('mqtt')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const crypto = require('crypto')
const path = require('path')
const LuaLoader = require(path.join(__dirname, './lua-loader'))
const EventEmitter = require('events')
const pinger = require(path.join(__dirname, './pinger'))
const ReplicaQueueCleaner = require(path.join(__dirname, './replica-queue-cleaner'))

const RETRY_TIMEOUT = config.replication_retry_timeout_sec * 1000
const MAX_REPLICATIONS = config.max_replications_sends

const db = redis.createClient(config.redis_replica_queue)
const log = intel.getLogger('DISPATCHER.REPLICA')
const cmdTopic = config.replica_cmd
const resTopic = config.replica_res
const myResTopic = config.replica_res + '/' + config.serial
const retryTopic = config.replica_cmd + '/' + config.serial
const vpnMembersTopic = '/' + config.serial + config.vpn_members_update

db.on('error', err => log.critical(`Redis error: ${err}`))

const vpnMembers = [config.serial]
let vpnMembersHash = ''

function createVpnMembersHash() {
  const hash = crypto.createHash('sha256')
  vpnMembers.forEach(serial => hash.update(serial))
  vpnMembersHash = hash.digest('hex')
}

createVpnMembersHash()

/**
 * @class Replicator represents events master-master replication mechanism main controller
 * @extends EventEmitter
 * @alias Replicator
 */
class Replicator extends EventEmitter {

  /**
   * Create new instance of replicator
   */
  constructor() {
    super()
    /**
     * MQTT client handler
     * @type {object}
     */
    this.client_ = null
    /**
     * Add to replication queue lua script sha
     * @type {string}
     */
    this.add_ = ''
    /**
     * Get event from replication queue lua script sha
     * @type {string}
     */
    this.get_ = ''
    /**
     * Remove from replication queue lua script sha
     * @type {string}
     */
    this.remove_ = ''
    /**
     * Retry timer handler
     * @type {number}
     */
    this.timer_ = null

    this.replicaCursor_ = 0
  }

  /**
   * Initialize replicator instance
   */
  init() {
    this.add_ = LuaLoader.getScriptSha('replica-queue-add.lua')
    this.get_ = LuaLoader.getScriptSha('replica-queue-get.lua')
    this.remove_ = LuaLoader.getScriptSha('replica-queue-remove.lua')

    if (!this.add_ || !this.get_ || !this.remove_) { log.error(`Error loading replication scripts!`) }

    this.updateVpnMembers()
    this.replicaCursor_ = 0

    if (this.client_) { this.client_.end() }
    this.client_ = mqtt.connect(config.mqtt_server)
    this.client_.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.client_.on('connect', () => {
      log.info(`Successfully connected to MQTT server "${config.mqtt_server}"`)
      this.client_.subscribe(cmdTopic, { qos: 2 }, err => {
        if (err) { return log.error(`Error subscribing to replication commands topic: ${err.message}`) }
      })
      this.client_.subscribe(myResTopic, { qos: 2 }, err => {
        if (err) { log.error(`Error subscribing to replication events topic: ${err.message}`) }
      })
      this.client_.subscribe(retryTopic, { qos: 2 }, err => {
        if (err) { log.error(`Error subscribing to replication retry topic: ${err.message}`) }
      })
      this.client_.subscribe(vpnMembersTopic, { qos: 2 }, err => {
        if (err) { log.error(`Error subscribing to vpn memers update topic: ${err.message}`) }
      })
    })

    this.client_.on('message', (topic, message) => {
      try {
        const data = JSON.parse(message)
        switch (topic) {
          case cmdTopic:
          case retryTopic: this.onReplica(data); break;
          case myResTopic: this.onResponse(data); break;
          case vpnMembersTopic: log.info(`Got vpn members update command!`); this.updateVpnMembers(); break;
          default: break;
        }
      } catch (err) {
        log.error(`Error handling message: ${message} from "${topic}": ${err.message}`)
      }
    })

    clearTimeout(this.timer_)
    this.timer_ = setTimeout(() => this.onRetryTimer(), RETRY_TIMEOUT)

    this.queueCleaner_ = new ReplicaQueueCleaner()
  }

  /**
   * Update vpn members list from db
   */
  updateVpnMembers() {
    db.multi()
      .select(4)
      .lrange('vpn_members', 0, -1, (err, res) => {
        if (err) { return log.error(`Error getting vpn members list: ${err}`) }
        vpnMembers.length = 0
        Array.prototype.push.apply(vpnMembers, res)
        vpnMembers.push(config.serial)
        vpnMembers.sort()
        createVpnMembersHash()
        log.info(`Updated vpn members list: ${JSON.stringify(vpnMembers)}, hash: ${vpnMembersHash}`)
      })
      .select(5)
      .exec(err => {
        if (err) { log.error(`Error while updating vpn members list: ${err}`) }
      })
  }

  /**
   * Replicate event
   * @param  {string} type  event type (access, audit or hardware)
   * @param  {object} event - event data
   * @return {Promise}       empty promise
   */
  replicate(type, event) {
    return new Promise((resolve, reject) => {
      const cmd = {
        req_id: event.uuid,
        controller: config.serial,
        timestamp: Date.now(),
        event_type: type,
        event,
        vpn_members: vpnMembersHash
      }
      db.evalsha(this.add_, 1, event.uuid, Date.now().toString(), type, err => {
        if (err) { return reject(new Error(`Error writing to recording queue: ${err}`)) }

        this.client_.publish(cmdTopic, JSON.stringify(cmd), { qos: 2 })
        log.verbose(`Sending event replication command for ${type} event ${event.uuid} at ${Date.now()}`)
        resolve()
      })
    })
  }

  /**
   * Handle replication command from other controller
   * @param  {object} cmd - replication command
   */
  onReplica(cmd) {
    if (cmd.controller === config.serial) { return }

    log.verbose(`Got ${cmd.event_type} event replication command "${cmd.event.uuid}" from ${cmd.controller} at ${Date.now()}`)

    if (cmd.vpn_members !== vpnMembersHash) {
      log.warn(`Got replication command from ${cmd.controller} with VPN members list mismatch:
        our: ${vpnMembersHash} (list: ${JSON.stringify(vpnMembers)}), other: ${cmd.vpn_members}, skipping update`)
      return
    }

    this.emit(cmd.event_type + 'Event', cmd)
  }

  /**
   * Send replication reply
   * @param  {object} cmd - replication command to reply to
   */
  sendReplicaReply(cmd) {
    const reply = {
      req_id: cmd.req_id,
      controller: config.serial,
      destination: cmd.controller,
      timestamp: Date.now()
    }

    this.client_.publish(resTopic + '/' + cmd.controller, JSON.stringify(reply), { qos: 2 })
  }

  /**
   * Handle replication response
   * @param  {object} res - replication response
   */
  onResponse(res) {
    if (res.controller === config.serial || (res.destination && res.destination !== config.serial)) { return }

    log.verbose(`Controller "${res.controller}" responded for ${res.req_id} at ${Date.now()}`)
    db.evalsha(this.remove_, 2, res.req_id, res.controller, err => {
      if (err) { return log.error(`Error removing replication queue: ${err}`) }
    })
  }

  /**
   * Send replication command retry
   * @param  {object} command     - replication command
   * @param  {string[]} receivers - controllers serials to send to
   */
  async sendRetry(command, receivers) {
    for (let receiver of receivers) {
      await new Promise(resolve => {
        log.debug(`Sending replication retry to ${receiver}`)
        command.retry = true
        this.client_.publish(cmdTopic + '/' + receiver, JSON.stringify(command), { qos: 2 }, resolve)
      })
    }
  }

  /**
   * Get retry queue window
   * @return {Promise<string[]>} promise with replication commands ids from retry window
   */
  getRetryWindow() {
    return new Promise((resolve, reject) => {
      db.lrange('commands_queue', this.replicaCursor_, this.replicaCursor_ + MAX_REPLICATIONS - 1, (err, res) => {
        if (err) { reject(new Error(`Error getting retry queue: ${err}`)) } else { resolve(res) }
      })
    })
  }

  /**
   * Get retry command data
   * @param  {string} commandId - command id (UUID)
   * @return {Promise<string[]>}           command data
   */
  getRetryData(commandId) {
    return new Promise((resolve, reject) => {
      db.evalsha(this.get_, 1, commandId, (err, res) => {
        if (err) { reject(new Error(`Error getting event ${commandId} from replication queue: ${err}`)) }
        resolve(res)
      })
    })
  }

  /**
   * Set right type of event props
   * @param {object} event - SKD event
   */
  updateEventPropsTypes(event) {
    const numProps = [ 'timestamp', 'request_ts', 'response_ts', 'card_privilege', 'tz_offset', 'error_code', 'card_privilege', 'access_point_privilege' ]
    numProps.forEach(prop => {
      if (prop in event) {
        event[prop] = Number.parseInt(event[prop], 10)
      }
    })
  }

  /**
   * Replication command retry timer callback
   */
  async onRetryTimer() {
    if (!this.get_) {
      log.error(`Can't send replica retry: get script not loaded!`)
      this.timer_ = setTimeout(() => this.onRetryTimer(), RETRY_TIMEOUT)
      return
    }

    // Skip retry if no one is available
    if (pinger.available_count === 0) {
      if (this.queueCleaner_) { await this.queueCleaner_.startCleanup() }
      this.timer_ = setTimeout(() => this.onRetryTimer(), RETRY_TIMEOUT)
      return
    }

    try {
      const ids = await this.getRetryWindow()

      // Nothing to replicate
      if (!ids.length) {
        this.replicaCursor_ = 0
        this.timer_ = setTimeout(() => this.onRetryTimer(), RETRY_TIMEOUT)
        return
      }

      let sends = 0
      const now = Date.now()
      const sendsPerController = vpnMembers.reduce((acc, serial) => { acc[serial] = 0; return acc }, {})
      const maxControllerSends = config.max_replications_sends_per_cluster_controller/vpnMembers.length
      for (let id of ids) {
        let res
        try {
          res = await this.getRetryData(id)
        } catch (err) {
          log.error(`Error getting event ${id} repliction data: ${err.message}, skipping retry`)
          continue
        }

        ++this.replicaCursor_

        // Event does not need to be resent if it does not exist or too recent
        if (res === null || (now - Number.parseInt(res[0], 10) < RETRY_TIMEOUT)) { continue }

        // Remove queue entries for non members
        let receivers = res[2]
        for (let i = 0; i < receivers.length; ++i) {
          const receiver = receivers[i]
          if (!vpnMembers.find(member => member === receiver)) {
            log.verbose(`Removing replication queue entry ${id} for non member ${receiver}`)
            await new Promise(resolve => {
              db.evalsha(this.remove_, 2, id, receiver, err => {
                if (err) { return log.error(`Error removing replication queue entry for non member: ${err}`) }
                resolve()
              })
            })
          }
        }

        // Check if receivers available
        receivers = res[2].filter(rcv => pinger.isAvailable(rcv) && sendsPerController[rcv] < maxControllerSends)
        if (!receivers.length) { continue }

        const timestamp = Number.parseInt(res[0], 10)
        const event_type = res[1]
        const data = res[3]
        const event = {}
        for (let i = 0; i < data.length; i += 2) {
          event[data[i]] = data[i+1]
        }

        this.updateEventPropsTypes(event)

        const command = {
          req_id: id,
          controller: config.serial,
          timestamp,
          event,
          event_type,
          vpn_members: vpnMembersHash
        }
        receivers.forEach(rcv => ++sendsPerController[rcv])
        await this.sendRetry(command, receivers)
        sends += receivers.length

        if (sends > MAX_REPLICATIONS) { break }
      }
      const timeout = sends < MAX_REPLICATIONS/2 ? 0 : RETRY_TIMEOUT
      this.timer_ = setTimeout(() => this.onRetryTimer(), timeout)
    } catch (err) {
      log.error(`Replication retry error: ${err.message}`)
      this.timer_ = setTimeout(() => this.onRetryTimer(), RETRY_TIMEOUT)
    }
  }

  /**
   * Release replicator instance
   */
  cleanup() {
    if (this.client_) { this.client_.end() }
    clearTimeout(this.timer_)
    this.timer_ = null
    this.queueCleaner_ = null
  }
}

const replicator = new Replicator()
process.on('SkdClose', () => {
  replicator.cleanup()
  db.quit()
})

module.exports = replicator
