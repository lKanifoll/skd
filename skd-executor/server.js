process.env.NODE_APP_INSTANCE = 'skd-executor'

const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')
const redis = require('redis')

// Configure logging
intel.basicConfig({
  format: {
    format: '%(date)s %(name)s %(levelname)s: %(message)s',
    datefmt: '%d.%m.%Y %H:%M:%S',
    colorize: true
  },
  level: intel.ALL
})

const log = intel.getLogger('SERVER')
const client = mqtt.connect(config.mqtt_host)
const mainDb = redis.createClient(config.redis_main)
const configDb = redis.createClient(config.redis_config)
const hwEventsTopic = '/' + config.serial + config.hardware_events_topic


mainDb.on('error', err => { log.error(`Redis main db error: ${err}`) })
configDb.on('error', err => { log.error(`Redis config db error: ${err}`) })

client.on('error', err => {
  log.error(`MQTT error: ${err}`)
})

client.on('connect', () => {
  log.info(`Successfully connected to MQTT server ${config.mqtt_host}`)
  client.subscribe(hwEventsTopic, err => {
    if (err) { log.error(`Error subscribing to ${hwEventsTopic}: ${err}`) }
  })
})

client.on('message', (topic, message) => {
  if (topic === hwEventsTopic) {
    log.debug(`Got hardware event: ${message}`)
    const event = JSON.parse(message)
    if (event.device_type === 'reader') {
      
    }
  }
})
