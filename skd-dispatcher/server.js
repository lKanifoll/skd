process.env.NODE_APP_INSTANCE = 'skd-dispatcher'

const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')
const path = require('path')

const AuditEventsHandler = require(path.join(__dirname, './handlers/audit-events-handler'))

const client = mqtt.connect(config.mqtt_host)

// Configure logging
intel.basicConfig({
  format: {
    format: '%(date)s %(name)s %(levelname)s: %(message)s',
    datefmt: '%d.%m.%Y %H:%M:%S',
    colorize: true
  },
  level: intel.ALL
})

const log = intel.getLogger('DISPATCHER')
const mTopicHandlers = new Map()
mTopicHandlers.set('/' + config.serial + config.audit_events_topic, new AuditEventsHandler())

client.on('message', (topic, message) => {
  log.debug(`Got message: ${message} from ${topic}`)
  const handler = mTopicHandlers.get(topic)
  if (handler) {
    let event = JSON.parse(message)
    try {
      handler.handleEvent(event)
    } catch(err) {
      log.error(`Error parsing message "${message}" from topic "${topic}": ${err.message}`)
    }
  } else {
    log.warn(`Unexpected topic "${topic}"`)
  }
})

client.on('connect', () => {
  mTopicHandlers.forEach((_handler, topic) => {
    client.subscribe(topic, err => {
      if (err) {
        log.error(`Error subscribing to "${topic}": ${err}`)
      } else {
        log.info(`Successfully subscribed to "${topic}"`)
      }
    })
  })
})

client.on('error', err => {
  log.error(`MQTT error: ${err}`)
})
