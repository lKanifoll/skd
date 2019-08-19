const mqtt = require('mqtt')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const LuaLoader = require('./lua-loader')
const EventEmitter = require('events')

const db = redis.createClient(config.redis_replica_queue)
const log = intel.getLogger('DISPATCHER.REPLICA')
const cmdTopic = config.replica_cmd
const resTopic = config.replica_res
const retryTopic = config.replica_cmd + '/' + config.serial
const vpnMembersTopic = '/' + config.serial + config.vpn_members_update

db.on('error', err => log.error(`Redis error: ${err}`))

const vpnMembers = [config.serial]

function validateVpnList(list) {
  if (list.length !== vpnMembers.length) { return false }
  for (let i = 0; i < list.length; ++i) {
    if (list[i] !== vpnMembers[i]) {
      return false
    }
  }

  return true
}

class Replicator extends EventEmitter {
  constructor() {
    super()
    this.client_ = null
    this.add_ = ''
    this.get_ = ''
    this.remove_ = ''
    this.timer_ = null
    this.lastVpnUpdate_ = 0
  }

  init() {
    this.add_ = LuaLoader.getScriptSha('replica-queue-add.lua')
    this.get_ = LuaLoader.getScriptSha('replica-queue-get.lua')
    this.remove_ = LuaLoader.getScriptSha('replica-queue-remove.lua')

    if (!this.add_ || !this.get_ || !this.remove_) { log.error(`Error loading replication scripts!`) }

    this.updateVpnMembers()

    if (this.client_) { this.client_.end() }
    this.client_ = mqtt.connect(config.mqtt_server)
    this.client_.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.client_.on('connect', () => {
      log.info(`Successfully connected to MQTT server "${config.mqtt_server}"`)
      this.client_.subscribe(cmdTopic, err => {
        if (err) { log.error(`Error subscribing to replication commands topic: ${err.message}`) }
      }, { qos: 2 })
      this.client_.subscribe(resTopic, err => {
        if (err) { log.error(`Error subscribing to replication events topic: ${err.message}`) }
      }, { qos: 2 })
      this.client_.subscribe(retryTopic, err => {
        if (err) { log.error(`Error subscribing to replication retry topic: ${err.message}`) }
      }, { qos: 2 })
      this.client_.subscribe(vpnMembersTopic, err => {
        if (err) { log.error(`Error subscribing to vpn memers update topic: ${err.message}`) }
      }, { qos: 2 })
    })

    this.client_.on('message', (topic, message) => {
      try {
        const data = JSON.parse(message)
        switch (topic) {
          case cmdTopic:
          case retryTopic: this.onReplica(data); break;
          case resTopic: this.onResponse(data); break;
          case vpnMembersTopic: log.debug(`Got vpn members update command!`); this.updateVpnMembers(); break;
          default: break;
        }
      } catch (err) {
        log.error(`Error handling message: ${message} from "${topic}": ${err.message}`)
      }
    })

    clearInterval(this.timer_)
    this.timer_ = setInterval(() => this.onRetryTimer(), 5000)
  }

  updateVpnMembers() {
    db.lrange('vpn_members', 0, -1, (err, res) => {
      if (err) { return log.error(`Error getting vpn members list: ${err}`) }
      vpnMembers.length = 0
      Array.prototype.push.apply(vpnMembers, res)
      vpnMembers.push(config.serial)
      vpnMembers.sort()
      this.lastVpnUpdate_ = 0
    })
  }

  replicate(type, event) {
    return new Promise((resolve, reject) => {
      const cmd = {
        req_id: event.uuid,
        controller: config.serial,
        timestamp: Date.now(),
        event_type: type,
        event,
        vpn_members: vpnMembers
      }
      db.evalsha(this.add_, 1, event.uuid, Date.now().toString(), event.type, err => {
        if (err) { return reject(new Error(`Error writing to recording queue: ${err}`)) }

        this.client_.publish(cmdTopic, JSON.stringify(cmd), { qos: 2 })
        log.verbose(`Sending event replication command for ${event.uuid} at ${Date.now()}`)
        resolve()
      })
    })
  }

  onReplica(cmd) {
    if (cmd.controller === config.serial) { return }

    log.verbose(`Got ${cmd.event_type} event replication command "${cmd.event.uuid}" at ${Date.now()}`)

    if (!validateVpnList(cmd.vpn_members)) {
      log.warn(`Got replication command from ${cmd.controller} with VPN members list mismatch:
        our: ${JSON.stringify(vpnMembers)}, other: ${JSON.stringify(cmd.vpn_members)}, skipping update`)
      return
    }

    this.emit(cmd.event_type + 'Event', cmd.event)
    const reply = {
      req_id: cmd.req_id,
      controller: config.serial,
      timestamp: Date.now()
    }
    this.client_.publish(resTopic, JSON.stringify(reply), { qos: 2 })
  }

  onResponse(res) {
    if (res.controller === config.serial) { return }

    log.info(`Controller "${res.controller}" responded for ${res.req_id} at ${Date.now()}`)
    db.evalsha(this.remove_, 2, res.req_id, res.controller, err => {
      if (err) { return log.error(`Error removing replication queue: ${err}`) }
    })
  }

  sendRetry(command, receivers) {
    receivers.forEach(receiver => {
      log.debug(`Sending replication retry to ${receiver}`)
      command.retry = true
      this.client_.publish(cmdTopic + '/' + receiver, JSON.stringify(command), { qos: 2 })
    })
  }

  onRetryTimer() {
    if (!this.get_) { return log.error(`Can't send replica retry: get script not loaded!`) }

    db.lrange('commands_queue', 0, -1, (err, res) => {
      if (err) { return log.error(`Error getting retry queue: ${err}`) }

      const ids = res
      ids.forEach(uuid => {
        db.evalsha(this.get_, 1, uuid, (err, res) => {
          if (err) { return log.error(`Error getting event from replication queue: ${err}`) }
          if (res === null) { return } // Event does not exits though do not need to be replicated

          const data = res[3]
          const event = {}
          for (let i = 0; i < data.length; i += 2) {
            event[data[i]] = [data[i+1]]
          }
          const command = {
            req_id: uuid,
            controller: config.controller,
            timestamp: res[0],
            event,
            vpn_members: vpnMembers
          }
          this.sendRetry(command, res[1])
        })
      })
    })
  }

  cleanup() {
    if (this.client_) { this.client_.end() }
    clearTimeout(this.timer_)
    this.timer_ = null
  }
}

process.on('SkdClose', () => replicator.cleanup())

const replicator = new Replicator()

module.exports = replicator
