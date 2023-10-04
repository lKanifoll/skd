const SseStream = require('./SseStream')
const mqtt = require('mqtt')
const intel = require('intel')
const config = require('config')
const DeviceModel = require('../nosql/device')
const SubdeviceModel = require('../nosql/subdevice')
const AccessPointModel = require('../nosql/access-point')

const log = intel.getLogger('REST.SSE_EMITTER')

const NOTIFICATION_EVENTS_TOPIC = '/' + config.serial + config.notification_events_topic
const AUDIT_EVENTS_TOPIC = '/' + config.serial + config.audit_events_topic
const USER_EVENTS_TOPIC = '/' + config.serial +  '/events/user-events'
const REPLICA_RETRY_TOPIC = config.events_replica + '/' + config.serial
const EXT_HOOK_REQ_TOPIC = '/' + config.serial + config.ext_hook_req_topic
const ALERTS = '/' + config.serial + '/events/alerts'
const FAILURE = '/' + config.serial + '/events/failure'
const SENSOR_STATE_UPDATE_TOPIC = `/${config.serial}${config.sensor_state_update_topic}`
const SENSOR_STATE_UPDATE_REPLICA = `${SENSOR_STATE_UPDATE_TOPIC}/replica`

class SseEmitter {
  constructor() {
    this.clients_ = []
    this.mqttClient_ = mqtt.connect(config.mqtt_server)
    this.mqttClient_.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.mqttClient_.on('connect', () => {
      log.info('Successfully connected to MQTT server ' + config.mqtt_server)
      this.mqttClient_.subscribe('/' + config.serial + '/log/all/#', err => {
        if (err) { return log.error(`Error subscribing to logs: ${err.message}`) }
      })
      this.mqttClient_.subscribe(config.events_replica, err => {
        if (err) { return log.error(`Error subscribing to events: ${err.message}`) }
      }, { qos: 2 })
      this.mqttClient_.subscribe(NOTIFICATION_EVENTS_TOPIC, err => {
        if (err) { return log.error(`Error subscribing to notification events: ${err.message}`) }
      }, { qos: 2 })
      this.mqttClient_.subscribe(USER_EVENTS_TOPIC, err => {
        if (err) { return log.error(`Error subscribing to user events topic: ${err.message}`) }
      }, { qos: 2 })
      this.mqttClient_.subscribe(REPLICA_RETRY_TOPIC, err => {
        if (err) { return log.error(`Error subscribing to events retry: ${err.message}`) }
      }, { qos: 2 })
      this.mqttClient_.subscribe(EXT_HOOK_REQ_TOPIC, err => {
        if (err) { return log.error(`Error subscribing to ext hook: ${err.message}`) }
      }, { qos: 2 })
      this.mqttClient_.subscribe(ALERTS, err => {
        if (err) { return log.error(`Error subscribing to ext hook: ${err.message}`) }
      }, { qos: 2 })
      this.mqttClient_.subscribe(FAILURE, err => {
        if (err) { return log.error(`Error subscribing to device status: ${err.message}`) }
      }, { qos: 2 })
      this.mqttClient_.subscribe(AUDIT_EVENTS_TOPIC, err => {
        if (err) { return log.error(`Error subscribing to audits events: ${err.message}`) }})
      this.mqttClient_.subscribe(SENSOR_STATE_UPDATE_TOPIC, err => {
        if (err) { return log.error(`Error subscribing to sensor state update: ${err.message}`) }
      }, { qos: 2 })
      this.mqttClient_.subscribe(SENSOR_STATE_UPDATE_REPLICA, err => {
        if (err) { return log.error(`Error subscribing to sensor state update replica: ${err.message}`) }
      }, { qos: 2 })
    })

    this.mqttClient_.on('message', async (topic, message) => {
      if (topic === config.events_replica || topic === REPLICA_RETRY_TOPIC) {
        const msg = JSON.parse(message)
        // Получаем uuid точки прохода для графплана
        if (msg.event.is_device_event) {
          const device = await DeviceModel.findByAddr(msg.controller, msg.event.device_addr)
          const dev_uuid = device.data_.uuid
          const subdev_addr = msg.event.subdev_addr
          const sub_dev = await SubdeviceModel.findByAddr(dev_uuid, subdev_addr)
          msg.event.access_point = sub_dev.data_.access_point
        }
        try {
          if (this.clients_.length) {
            this.clients_.forEach(client => client.write({ event: msg.event_type, data: JSON.stringify(msg.event) }))
          }
        } catch (err) { /* skip */ }
      } else if (topic === NOTIFICATION_EVENTS_TOPIC) {
        try {
          const event = JSON.parse(message)
          if (event.error_code === 2001) { this.clients_.forEach(client => client.write({ event: 'notification', data: message.toString() })) }
        } catch (err) { /* skip */ }
      } else if (topic === EXT_HOOK_REQ_TOPIC) {
        this.clients_.forEach(client => client.write({ event: 'access_confirmation', data: message.toString() }))
      } else if (topic === ALERTS) {
        this.clients_.forEach(client => client.write({ event: 'alerts', data: message.toString() }))
      } else if (topic === FAILURE) {
        const msg = JSON.parse(message)
        if (msg.access_point) {
          const point = await AccessPointModel.findById(msg.access_point)
          const devices = await AccessPointModel.readPointDevices(point)
          msg.is_failure_point = devices.some(device => device.error_status)
          this.clients_.forEach(client => client.write({ event: 'failure', data: JSON.stringify(msg) }))
        }
      } else if (topic === USER_EVENTS_TOPIC) {
        const event = JSON.parse(message)
        this.clients_.forEach(client => client.write({ event: event.eventType, data: message.toString() }))
      } else  if (topic === AUDIT_EVENTS_TOPIC) {
        const event = JSON.parse(message)
        if (event.skipReplication) this.clients_.forEach(client => client.write({ event: 'audit', data: message.toString() }))
      } else if (topic === SENSOR_STATE_UPDATE_TOPIC || topic === SENSOR_STATE_UPDATE_REPLICA) {
        this.clients_.forEach(client => client.write({ event: 'sensor_state_update', data: message.toString() }))
       }

      else {
        this.clients_.forEach(client => client.write({ event: 'log', data: message.toString() }))
      }
    })

    // SSE ping timer
    this.timer_ = setInterval(() => {
      this.clients_.forEach(client => client.write({ event: 'ping', data: 'ping' }))
    }, 30000)
  }

  onConnection(req, res) {
    const sse = new SseStream(req)
    sse.pipe(res)
    this.clients_.push(sse)
    log.debug(`New SSE client connected from ${req.ip}, now connected clients: ${this.clients_.length}`)

    res.on('close', () => {
      this.clients_ = this.clients_.filter(client => client !== sse)
      log.debug(`SSE client disconnected, now connected clients: ${this.clients_.length}`)
      res.end()
    })
  }

  sendMessage(event, data) {
    this.clients_.forEach(client => client.write({ event, data }))
  }

  close() {
    this.clients_.forEach(client => client.end())
    this.clients_ = []
    clearInterval(this.timer_)
  }

  closeMqtt() {
    this.mqttClient_.end()
  }
}

const emitter = new SseEmitter()

process.on('SkdClose', () => {
  emitter.close()
  emitter.closeMqtt()
})

module.exports = emitter
