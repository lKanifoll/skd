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

async function runGenerator() {
  log.debug('Generating demo data')

  const demo = new DemoGenerator(client, { staff_size: 1000, event_timeout_min: 100, event_timeout_max: 500 })
  try {
    await demo.generateData()
    log.info('Successfully generated demo data. Starting generating events')
    demo.startGeneratingEvents()

    setTimeout(async() => {
      log.info('Stopping generating events')
      demo.stopGeneratingEvents()
      log.info('Removing demo data')
      await demo.removeGeneratedData()
      process.exit(0)
    }, 300000)
  } catch (err) {
    log.error(`Error generating demo: ${err}`)
    await demo.removeGeneratedData()
    process.exit(1)
  }
}

client.on('connect', () => {
  log.debug(`Successfully connected to MQTT server`)
  client.subscribe(hardwareTopic, err => {
    if (err) { log.error(`Error subscribing to ${topic}: ${err}`) }
    else {
      runGenerator()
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
