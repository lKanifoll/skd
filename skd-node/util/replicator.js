const mqtt = require('mqtt')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const genUuid = require('uuid/v1')
const EventEmitter = require('events')
const LuaLoader = require('./lua-loader')
// const ImageModel = require('../nosql/image')

const RETRY_TIMEOUT = config.replication_retry_timeout_sec * 1000

const db = redis.createClient(config.redis_replica_queue)
const log = intel.getLogger('REST.REPLICA')
const cmdTopic = config.replica_cmd
const resTopic = config.replica_res
const retryTopic = config.replica_cmd + '/' + config.serial
const vpnMembersTopic = '/' + config.serial + config.vpn_members_update

db.on('error', err => log.error(`Redis error: ${err}`))

const vpnMembers = [config.serial]
let ImageModel = null

function validateVpnList(list) {
  if (list.length !== vpnMembers.length) { return false }
  for (let i = 0; i < list.length; ++i) {
    if (list[i] !== vpnMembers[i]) {
      return false
    }
  }

  return true
}

/**
 * @class Replicator represents master-master replication mechanism main controller
 * @extends EventEmitter
 * @alias Replicator
 */
class Replicator extends EventEmitter {
  constructor() {
    super()
    this.client_ = null
    this.add_ = ''
    this.remove_ = ''
    this.addMember_ = ''
    this.removeMember_ = ''
    this.timer_ = null
    this.ignoreMode_ = false
  }

  get vpn_members() { return vpnMembers }

  init(imageModel) {
    ImageModel = imageModel
    this.add_ = LuaLoader.getScriptSha('replication-queue/add.lua')
    this.remove_ = LuaLoader.getScriptSha('replication-queue/remove.lua')
    this.addMember_ = LuaLoader.getScriptSha('vpn/add.lua')
    this.removeMember_ = LuaLoader.getScriptSha('vpn/remove.lua')

    if (!this.add_ || !this.remove_ || !this.addMember_) { log.error(`Error loading replication scripts!`) }

    // Read vpn members list
    this.updateVpnMembers()

    if (this.client_) { this.client_.end() }
    this.client_ = mqtt.connect(config.mqtt_server)
    this.client_.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.client_.on('connect', () => {
      log.info(`Successfully connected to MQTT server "${config.mqtt_server}"`)
      this.client_.subscribe(cmdTopic, err => {
        if (err) { log.error(`Error subscribing to replication commands topic: ${err.message}`) }
      })
      this.client_.subscribe(resTopic, err => {
        if (err) { log.error(`Error subscribing to replication events topic: ${err.message}`) }
      })
      this.client_.subscribe(retryTopic, err => {
        if (err) { log.error(`Error subscribing to replication retry topic: ${err.message}`) }
      })
    })

    this.client_.on('message', (topic, message) => {
      try {
        const data = JSON.parse(message)
        switch (topic) {
          case cmdTopic:
          case retryTopic: this.onReplica(data); break;
          case resTopic: this.onResponse(data); break;
          default: break;
        }
      } catch (err) {
        log.error(`Error handling message: ${message} from "${topic}": ${err.message}`)
      }
    })

    clearInterval(this.timer_)
    this.timer_ = setInterval(() => this.onRetryTimer(), RETRY_TIMEOUT)
  }

  setIgnoreMode() {
    this.ignoreMode_ = true
  }

  unsetIgnoreMode() {
    this.ignoreMode_ = false
  }

  onDevicesUpdate() {
    this.emit('devicesListChanged')
  }

  updateVpnMembers() {
    db.lrange('vpn_members', 0, -1, (err, res) => {
      if (err) { return log.error(`Error getting vpn members list: ${err}`) }
      vpnMembers.length = 0
      Array.prototype.push.apply(vpnMembers, res)
      vpnMembers.push(config.serial)
      vpnMembers.sort()
      this.client_.publish(vpnMembersTopic, JSON.stringify({ update: 'all' }), { qos: 2 })
    })
  }

  onRemovedFromVpn() {
    const multi = db.multi()
    multi.flushdb()
    multi.select(5)
    multi.flushdb()
    multi.select(4)
    multi.exec(err => {
      if (err) { log.error(`Error clearing data on being removed from VPN`) }
    })
    this.emit('removedFromVpn')
  }

  async addReplicationMember(serial) {
    await this.replicate('vpn/add.lua', [serial], [])

    return new Promise((resolve, reject) => {
      db.evalsha(this.addMember_, 1, serial, err => {
        if (err) {
          const message = `Error saving new vpn member to db: ${err}`
          log.error(message)
          reject(new Error(message))
        } else {
          vpnMembers.push(serial)
          vpnMembers.sort()
          this.client_.publish(vpnMembersTopic, JSON.stringify({ add: serial }), { qos: 2 })
          resolve()
        }
      })
    })
  }

  async removeReplicationMember(serial) {
    await this.replicate('vpn/remove.lua', [serial], [])

    return new Promise((resolve, reject) => {
      db.evalsha(this.removeMember_, 1, serial, err => {
        if (err) {
          const message = `Error removing vpn member from db: ${err}`
          log.error(message)
          reject(new Error(message))
        } else {
          const update = vpnMembers.filter(item => item !== serial)
          vpnMembers.length = 0
          Array.prototype.push.apply(vpnMembers, update)
          this.emit('controllerRemovedfromVpn', serial)
          this.client_.publish(vpnMembersTopic, JSON.stringify({ remove: serial }), { qos: 2 })
          resolve()
        }
      })
    })
  }

  replicate(script, keys, args = []) {
    if (this.ignoreMode_) { return Promise.resolve() }

    return new Promise((resolve, reject) => {
      const req_id = genUuid()
      const cmd = {
        req_id,
        controller: config.serial,
        timestamp: Date.now(),
        script,
        keys,
        args,
        vpn_members: vpnMembers
      }
      db.evalsha(this.add_, 2, req_id, script, Date.now().toString(), JSON.stringify(keys), JSON.stringify(args), err => {
        if (err) { return reject(new Error(`Error writing to recording queue: ${err}`)) }

        this.client_.publish(cmdTopic, JSON.stringify(cmd), { qos: 2 })
        log.debug(`Sending replication command ${req_id} at ${Date.now()}`)
        resolve()
      })
    })
  }

  handleVpnAddReplica(serial) {
    if (vpnMembers.find(ctl => ctl === serial) === undefined) {
      vpnMembers.push(serial)
      vpnMembers.sort()
    }
  }

  handleVpnRemoveReplica(serial) {
    if (serial === config.serial) {
      // If we were removed from VPN
      log.warn(`We have been removed from VPN!`)
      vpnMembers.length = 0
      vpnMembers.push(config.serial)
      this.onRemovedFromVpn()
    } else {
      const update = vpnMembers.filter(item => item !== serial)
      vpnMembers.length = 0
      Array.prototype.push.apply(vpnMembers, update)
    }
  }

  onReplica(cmd) {
    if (cmd.controller === config.serial || this.ignoreMode_) { return }

    log.debug(`Got replication command ${cmd.req_id} with script "${cmd.script}" from ${cmd.controller} at ${Date.now()}`)

    // Handle image replication
    let imageReplica = false
    if (cmd.script.indexOf('image/') !== -1) {
      imageReplica = true
      // Change image path to satisfy our config
      cmd.args[0] = ImageModel.generateImagePath(cmd.keys[0])
    }

    // Handle vpn members replication
    const vpnAdd = cmd.script === 'vpn/add.lua'
    const vpnRemove = cmd.script === 'vpn/remove.lua'
    // Skip adding ourselves
    if (vpnAdd && cmd.keys[0] === config.serial) {
      const reply = {
        req_id: cmd.req_id,
        controller: config.serial,
        timestamp: Date.now()
      }
      this.client_.publish(resTopic, JSON.stringify(reply), { qos: 2 })
      return
    }
    // Skip removing non-existing controller
    if (vpnRemove && vpnMembers.find(serial => serial === cmd.keys[0]) === undefined) { return }
    // Check if vpn members lists equal
    if (!vpnAdd && !vpnRemove && !validateVpnList(cmd.vpn_members)) {
      log.warn(`Got replication command from ${cmd.controller} with VPN members list mismatch:
        our: ${JSON.stringify(vpnMembers)}, other: ${JSON.stringify(cmd.vpn_members)}, skipping update`)
      return
    }

    const sha = LuaLoader.getScriptSha(cmd.script)
    if (sha) {
      const args = [sha, cmd.keys.length]
      Array.prototype.push.apply(args, cmd.keys)
      Array.prototype.push.apply(args, cmd.args),
      args.push('r') // replication flag
      args.push(config.serial > cmd.controller) // revision conflict arbitration flag
      db.evalsha(args, (err, res) => {
        if (err) {
          this.client_.publish(resTopic, JSON.stringify({
            req_id: cmd.req_id,
            controller: config.serial,
            timestamp: Date.now()
          }), { qos: 2 })
          log.error(`Error executing replication command: ${JSON.stringify(cmd)}, error: ${err}`)
          return
        }

        if (Array.isArray(res) && res[0] === 'error') {
          return log.error(`Replication script returned error: ${res[1]}, skipping...`)
        }

        if (cmd.script === 'device/delete.lua' || cmd.script === 'device_search/save.lua') {
          this.onDevicesUpdate()
        } else if (cmd.script === 'auth-user/delete.lua') {
          this.emit('authUserDeleted')
        } if (imageReplica && res !== null) {
          const image = new ImageModel({ uuid: cmd.keys[0], path: cmd.args[0], image_data: cmd.args[1] })
          image.writeImage().catch(err => log.error(`Error writing image ${cmd.keys[0]} to disk: ${err.message}`))
        } else if (vpnAdd) {
          this.handleVpnAddReplica(cmd.keys[0])
        } else if (vpnRemove) {
          this.handleVpnRemoveReplica(cmd.keys[0])
        }

        const reply = {
          req_id: cmd.req_id,
          controller: config.serial,
          timestamp: Date.now()
        }
        this.client_.publish(resTopic, JSON.stringify(reply), { qos: 2 })
      })
    } else {
      log.error(`Script ${cmd.script} was not found`)
    }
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
    if (this.ignoreMode_) { return }

    db.lrange('commands_queue', 0, -1, (err, res) => {
      if (err) { return log.error(`Error getting retry queue: ${err}`) }

      const ids = res
      ids.forEach(uuid => {
        const multi = db.multi()
        multi.hgetall('command:' + uuid)
        multi.lrange('command:' + uuid + ':receivers', 0, -1)
        multi.exec((err, results) => {
          if (err) { return log.error(`Error getting command data: ${err}`) }
          for (res of results) {
            if (res instanceof redis.RedisError) {
              log.error(`Error getting command data: ${res}`)
              return
            }
          }

          if (results[0] === null) { return }

          const command = results[0]
          if (Date.now() - command.timestamp >= 5000) {
            command.keys = JSON.parse(command.keys)
            command.args = JSON.parse(command.args)
            command.controller = config.serial
            command.vpn_members = vpnMembers
            this.sendRetry(command, results[1])
          }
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

const replicator = new Replicator()
process.on('SkdClose', () => {
  replicator.cleanup()
  db.quit()
})

module.exports = replicator
