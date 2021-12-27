process.env.NODE_APP_INSTANCE = 'skd-demo'

const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')
const path = require('path')
const getopt = require('node-getopt')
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

const client = mqtt.connect(config.mqtt_server)
const hardwareTopic = '/' + config.serial + config.hardware_commands_topic

const opt = getopt.create([
  ['s', 'staff=ARG', 'amount to random staff to generate', 10],
  ['n', 'min=ARG', 'minimum timeout between events in ms', 1000],
  ['x', 'max=ARG', 'maximum timeout between events in ms', 5000],
  ['t', 'time=ARG', 'events generating overall time in secs', 10]
]).bindHelp().parseSystem()

async function runGenerator() {
  log.debug(`Generating demo data, options: ${JSON.stringify(opt.options)}`)

  const demo = new DemoGenerator(client, {
    staff_size: opt.options.staff,
    event_timeout_min: opt.options.min,
    event_timeout_max: opt.options.max
  })

  process.on('SIGINT', async () => {
    log.warn(`Caught SIGINT signal, cleaning up...`)
    const status = 0
    try {
      demo.stopGeneratingEvents()
      await demo.removeGeneratedData()
    } catch (err) {
      log.error(`Error cleaning up: ${err}`)
      status = 1
    }
    log.warn(`Exiting...`)
    process.exit(status)
  })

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
    }, opt.options.time*1000)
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

client.on('error', err => {
  log.error(`MQTT error: ${err}`)
})

client.on('message', (topic, message) => {
  if (topic === hardwareTopic) {
    hCmdLog.debug(`New command: ${message}`)
  } else {
    log.warn(`Unexpected message from ${topic}: ${message}`)
  }
})
