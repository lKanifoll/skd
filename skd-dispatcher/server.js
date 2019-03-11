process.env.NODE_APP_INSTANCE = 'skd-dispatcher'

const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')
const path = require('path')

const AuditEventsHandler = require(path.join(__dirname, './handlers/audit-events-handler'))
const AccessEventsHandler = require(path.join(__dirname, './handlers/access-events-handler'))
const LuaLoader = require(path.join(__dirname, './util/lua-loader'))

// Configure logging
intel.basicConfig({
  format: {
    format: '%(date)s %(name)s %(levelname)s: %(message)s',
    datefmt: '%d.%m.%Y %H:%M:%S-%L',
    colorize: true
  },
  level: intel.ALL
})

const log = intel.getLogger('DISPATCHER')

// Load lua scripts
LuaLoader.loadScripts(path.join(__dirname, './lua'))
  .then(loaded => {
    Object.keys(loaded).forEach(item => {
      log.debug(`${item} -> ${loaded[item]}`)
    })

    log.info(`Connecting to MQTT server ${config.mqtt_server}`)
    const client = mqtt.connect(config.mqtt_server)

    const mTopicHandlers = new Map()
    mTopicHandlers.set('/' + config.serial + config.audit_events_topic, new AuditEventsHandler())
    mTopicHandlers.set('/' + config.serial + config.access_events_topic, new AccessEventsHandler(client))

    client.on('message', async (topic, message) => {
      log.debug(`Got message: ${message} from ${topic}`)
      const handler = mTopicHandlers.get(topic)
      if (handler) {
        try {
          const event = JSON.parse(message)
          await handler.handleEvent(event)
        } catch(err) {
          log.error(`Error processing message "${message}" from topic "${topic}": ${err.message}`)
        }
      } else {
        log.warn(`Unexpected topic "${topic}"`)
      }
    })

    client.on('connect', () => {
      log.info(`Successfully connected to MQTT server`)
      mTopicHandlers.forEach((_handler, topic) => {
        client.subscribe(topic, { qos: 2 }, err => {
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
  })
  .catch(err => {
    log.error(`Error loading lua scripts: ${err.message}`)
  })
