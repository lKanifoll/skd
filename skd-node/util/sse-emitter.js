const SseStream = require('ssestream')
const mqtt = require('mqtt')
const intel = require('intel')
const config = require('config')

const log = intel.getLogger('REST.SSE_EMITTER')

const NOTIFICATION_EVENTS_TOPIC = '/' + config.serial + config.notification_events_topic
const REPLICA_RETRY_TOPIC = config.events_replica + '/' + config.serial
const EXT_HOOK_REQ_TOPIC = '/' + config.serial + config.ext_hook_req_topic
const ALERTS = '/' + config.serial + '/events/alerts'

// const TOPICS = {
//   'log-all-#': '/' + config.serial + '/log/all/#',
//   'events_replica': config.events_replica,
//   'NOTIFICATION_EVENTS_TOPIC': '/' + config.serial + config.notification_events_topic,
//   'REPLICA_RETRY_TOPIC': config.events_replica + '/' + config.serial,
//   'EXT_HOOK_REQ_TOPIC': '/' + config.serial + config.ext_hook_req_topic,
//   'ALERTS': '/' + config.serial + '/events/alerts'
// }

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
      this.mqttClient_.subscribe(REPLICA_RETRY_TOPIC, err => {
        if (err) { return log.error(`Error subscribing to events retry: ${err.message}`) }
      }, { qos: 2 })
      this.mqttClient_.subscribe(EXT_HOOK_REQ_TOPIC, err => {
        if (err) { return log.error(`Error subscribing to ext hook: ${err.message}`) }
      }, { qos: 2 })
      this.mqttClient_.subscribe(ALERTS, err => {
        if (err) { return log.error(`Error subscribing to ext hook: ${err.message}`) }
      }, { qos: 2 })
    })

    this.mqttClient_.on('message', (topic, message) => {
      if (topic === config.events_replica || topic === REPLICA_RETRY_TOPIC) {
        try {
          if (this.clients_.length) {
            const replica = JSON.parse(message)
            this.clients_.forEach(client => client.write({ event: replica.event_type, data: JSON.stringify(replica.event) }))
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

  // initMQTTSubscribes(topics) {
  //   this.mqttClient_.on('connect', () => {
  //     log.info('Successfully connected to MQTT server ' + config.mqtt_server)
  //     topics.forEach(topic => {
  //       this.mqttClient_.subscribe(topic, err => {
  //         if (err) { return log.error(`Error subscribing to logs: ${err.message}`) }
  //       }, { qos: 2 })
  //     })
  //   })
  // }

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
