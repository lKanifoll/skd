process.env.NODE_APP_INSTANCE = 'skd-executor'

const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')
const redis = require('redis')
const path = require('path')
const HandlerFactory = require(path.join(__dirname, './handlers/handler-factory'))

// Configure logging
intel.basicConfig({
  format: {
    format: '%(date)s %(name)s %(levelname)s: %(message)s',
    datefmt: '%d.%m.%Y %H:%M:%S',
    colorize: true
  },
  level: intel.ALL
})

const log = intel.getLogger('EXECUTOR')
const client = mqtt.connect(config.mqtt_server)
const mainDb = redis.createClient(config.redis_main)
const configDb = redis.createClient(config.redis_config)
const hwEventsTopic = '/' + config.serial + config.hardware_events_topic
const accessCmdsTopic = '/' + config.serial + config.access_commands_topic


mainDb.on('error', err => { log.error(`Redis main db error: ${err}`) })
configDb.on('error', err => { log.error(`Redis config db error: ${err}`) })

client.on('error', err => {
  log.error(`MQTT error: ${err}`)
})

client.on('connect', () => {
  log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
  client.subscribe(hwEventsTopic, err => {
    if (err) { log.error(`Error subscribing to ${hwEventsTopic}: ${err}`) }
  })
  client.subscribe(accessCmdsTopic, err => {
    if (err) { log.error(`Error subscribing to ${accessCmdsTopic}: ${err}`) }
  })
})

const factory = new HandlerFactory(client)
client.on('message', (topic, message) => {
  try {
    const event = JSON.parse(message)
    switch (topic) {
      case hwEventsTopic:
        log.debug(`Got hardware event: ${message}`)
        factory.getHandler().onEvent(event)
        break
      case accessCmdsTopic:
        log.debug(`Got access command: ${message}`)
        factory.getHandler(event.req_id).onEvent(event)
        break
    }
  } catch (err) {
    log.error(`Error handling MQTT message on topic ${topic}: ${err.message}`)
  }
})
