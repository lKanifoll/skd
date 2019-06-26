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
      this.mqttClient_.subscribe('/' + config.serial + '/events/+', err => {
        if (err) { return log.error(`Error subscribing to events: ${err.message}`) }
      })
      this.mqttClient_.subscribe('/' + config.serial + '/commands/+', err => {
        if (err) { return log.error(`Error subscribing to commands: ${err.message}`) }
      })
    })

    this.mqttClient_.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.mqttClient_.on('message', (topic, message) => {
      if (topic.indexOf('log') !== -1) {
        this.clients_.forEach(client => client.send({ event: 'log', data: message.toString() }))
      } else if (topic.indexOf('access') !== -1 ) {
        this.clients_.forEach(client => client.send({ event: 'access', data: message.toString() }))
      } else if (topic.indexOf('audit') !== -1) {
        this.clients_.forEach(client => client.send({ event: 'audit', data: message.toString() }))
      }
    })
  }

  inject(server) {
    if (this.sse_) { this.close() }

    this.sse_ = new SSE(server)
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
