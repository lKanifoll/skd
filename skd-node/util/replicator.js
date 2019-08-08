const mqtt = require('mqtt')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const genUuid = require('uuid/v1')
const EventEmitter = require('events')
const LuaLoader = require('./lua-loader')

const db = redis.createClient(config.redis_replica_queue)
const log = intel.getLogger('REST.REPLICA')
const cmdTopic = config.replica_cmd
const resTopic = config.replica_res
const retryTopic = config.replica_cmd + '/' + config.serial

db.on('error', err => log.error(`Redis error: ${err}`))

class Replicator extends EventEmitter {
  constructor() {
    super()
    this.client_ = null
    this.add_ = ''
    this.remove_ = ''
    this.timer_ = null
    this.ignoreMode_ = false
  }

  init() {
    this.add_ = LuaLoader.getScriptSha('replication-queue/add.lua')
    this.remove_ = LuaLoader.getScriptSha('replication-queue/remove.lua')

    if (!this.add_ || !this.remove_) { log.error(`Error loading replication scripts!`) }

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
    this.timer_ = setInterval(() => this.onRetryTimer(), 5000)
  }

  setIgnoreMode() {
    this.ignoreMode_ = true
  }

  unsetIgnoreMode() {
    this.ignoreMode_ = false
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
        args
      }
      db.evalsha(this.add_, 2, req_id, script, Date.now().toString(), JSON.stringify(keys), JSON.stringify(args), err => {
        if (err) { return reject(new Error(`Error writing to recording queue: ${err}`)) }

        this.client_.publish(cmdTopic, JSON.stringify(cmd), { qos: 2 })
        log.debug(`Sending replication command ${req_id} at ${Date.now()}`)
        resolve()
      })
    })
  }

  onReplica(cmd) {
    if (cmd.controller === config.serial || this.ignoreMode_) { return }

    log.debug(`Got replication command ${cmd.req_id} with script "${cmd.script}" at ${Date.now()}`)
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
          this.emit('devicesListChanged')
        } else if (cmd.script === 'auth-user/delete.lua') {
          this.emit('authUserDeleted')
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

          const command = results[0]
          if (Date.now() - command.timestamp >= 5000) {
            command.keys = JSON.parse(command.keys)
            command.args = JSON.parse(command.args)
            command.controller = config.serial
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
