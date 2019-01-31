process.env.NODE_APP_INSTANCE = 'skd-demo'

const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')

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
const hCmdLog = intel.getLogger('SERVER.COMMANDS.HARDWARE')

const clinet = mqtt.connect(config.mqtt_host)
const hardwareTopic = '/' + config.serial + config.hardware_commands_topic

client.on('connect', () => {
  log.debug(`Successfully connected to MQTT server`)
  client.subscribe(topic, err => {
    log.error(`Error subscribing to ${topic}: ${err}`)
  })
})

client.on('message', (topic, message) => {
  if (topic === hardwareTopic) {
    hCmdLog.debug(`New command: ${message}`)
  } else {
    
  }
})
