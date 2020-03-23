const mqtt = require('mqtt')
const intel = require('intel')
const config = require('config')
const redis = require('redis')
const path = require('path')
const LuaLoader = require(path.join(__dirname, './lua-loader'))

const STATUS_TOPIC = config.replica_device_status
const UPDATE_TIMEOUT = config.device_status_update_timeout_sec*1000

const log = intel.getLogger('DISPATCHER.DEVICE_STATUS')
const db = redis.createClient(config.redis_main)
db.on('error', err => log.critical(`Redis error: ${err}`))

class DeviceStatusUpdater {
  constructor() {
    this.client_ = null
    this.timer_ = null
    this.getStatus_ = ''
    this.setStatus_ = ''
  }

  start() {
    this.getStatus_ = LuaLoader.getScriptSha('get-device-status.lua')
    this.setStatus_ = LuaLoader.getScriptSha('set-device-status.lua')
    if (!this.getStatus_ || !this.setStatus_) {
      log.error('Error loading device status scripts')
      return
    }

    this.client_ = mqtt.connect(config.mqtt_server)

    this.client_.on('connect', () => {
      this.client_.subscribe(STATUS_TOPIC, { qos: 2 }, err => {
        if (err) { log.error(`Error subscribing  to ${STATUS_TOPIC}: ${err.message}`) }
      })
    })

    this.client_.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.client_.on('message', this.onStatusReceived.bind(this))

    this.timer_ = setInterval(this.onUpdateStatus.bind(this), UPDATE_TIMEOUT)
  }

  stop() {
    this.clearInterval(this.timer_)
    this.client_.end()
  }

  onStatusReceived(_topic, message) {
    try {
      const data = JSON.parse(message)

      // Skip ourselves
      if (data.serial === config.serial) { return }

      log.verbose(`Got devices status update from ${data.serial}: ${JSON.stringify(data)}`)
      db.evalsha(this.setStatus_, 1, data.serial, JSON.stringify(data.status || {}), JSON.stringify(data.state || {}), err => {
        if (err) { return log.error(`Error setting devices status from ${data.serial}: ${err}`) }
      })
    } catch (err) {
      log.error(`Error handling devices status update (${message}): ${err.message}`)
    }
  }

  onUpdateStatus() {
    db.evalsha(this.getStatus_, 1, config.serial, (err, res) => {
      if (err) { return log.error(`Error getting status from db: ${err}`) }
      if (!this.client_) { return }

      const status = {}
      for (let i = 0; i < res[0].length; i += 2) {
        status[res[0][i]] = res[0][i+1]
      }

      const state = {}
      for (let i = 0; i < res[1].length; i += 2) {
        state[res[1][i]] = res[1][i+1]
      }

      this.client_.publish(STATUS_TOPIC, JSON.stringify({ serial: config.serial, status, state }), { qos: 2 })
    })
  }
}

const updater = new DeviceStatusUpdater
module.exports = updater
