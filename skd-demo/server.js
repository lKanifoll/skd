process.env.NODE_APP_INSTANCE = 'skd-demo'

const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')
const path = require('path')
const DemoGenerator = require(path.join(__dirname, './src/demo-generator'))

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

const client = mqtt.connect(config.mqtt_host)
const hardwareTopic = '/' + config.serial + config.hardware_commands_topic

client.on('connect', () => {
  log.debug(`Successfully connected to MQTT server`)
  client.subscribe(hardwareTopic, err => {
    if (err) { log.error(`Error subscribing to ${topic}: ${err}`) }
    else {
      log.debug('Generating demo data')
      const demo = new DemoGenerator(client)
      demo.generateData()
        .then(() => {
          log.info('Successfully generated demo data')
          setTimeout(() => {
            log.info('Removing demo data')
            demo.removeGeneratedData().catch(err => {
              log.error(`Error removing generated data: ${err.message}`)
            })
          }, 60000)
        })
        .catch(err => {
          log.error(`Error generating demo data: ${err}`)
          demo.removeGeneratedData()
        })
    }
  })
})

client.on('message', (topic, message) => {
  if (topic === hardwareTopic) {
    hCmdLog.debug(`New command: ${message}`)
  } else {
    log.warn(`Unexpected message from ${topic}: ${message}`)
  }
})
