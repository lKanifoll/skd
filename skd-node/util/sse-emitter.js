const SSE = require('sse')
const mqtt = require('mqtt')
const intel = require('intel')
const config = require('config')

const log = intel.getLogger('REST.SSE_EMITTER')

class SseEmitter {
  constructor() {
    this.sse_ = null
    this.clients_ = []
    this.mqttClient_ = mqtt.connect(config.mqtt_server)
    this.mqttClient_.on('connect', () => {
      log.info('Successfully connected to MQTT server ' + config.mqtt_server)
      this.mqttClient_.subscribe('/' + config.serial + '/log/all/#', err => {
        if (err) { return log.error(`Error subscribing to logs: ${err.message}`) }
      })
      this.mqttClient_.subscribe(config.events_replica, err => {
        if (err) { return log.error(`Error subscribing to events: ${err.message}`) }
      }, { qos: 2 })
    })

    this.mqttClient_.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.mqttClient_.on('message', (topic, message) => {
      if (topic === config.events_replica) {
        try {
          if (this.clients_.length) {
            const replica = JSON.parse(message)
            this.clients_.forEach(client => client.send({ event: replica.event_type, data: JSON.stringify(replica.event) }))
          }
        } catch (err) {
          ;;
        }
      } else {
        this.clients_.forEach(client => client.send({ event: 'log', data: message.toString() }))
      }
    })

    // SSE ping timer
    this.timer_ = setInterval(() => {
      this.clients_.forEach(client => client.send({ event: 'ping', data: 'ping' }))
    }, 30000)
  }

  inject(server, verifyRequest) {
    if (this.sse_) { this.close() }

    this.sse_ = new SSE(server, { verifyRequest })
    this.sse_.on('connection', client => {
      this.clients_.push(client)
      client.on('close', () => {
        this.clients_ = this.clients_.filter(item => item !== client)
        log.debug(`SSE client disconnected, now connected clients: ${this.clients_.length}`)
      })
      log.debug(`New SSE client connected, now connected clients: ${this.clients_.length}`)
    })
  }

  close() {
    if (this.sse_) {
      this.clients_.forEach(client => client.close())
      this.clients_ = []
      this.sse_ = null
    }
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
