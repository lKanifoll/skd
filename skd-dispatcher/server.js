process.env.NODE_APP_INSTANCE = 'skd-dispatcher'

const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')
const path = require('path')
const { DateTime } = require('luxon')

// Set current time zone
process.env.TZ_OFFSET = DateTime.local().offset

const AlertsEventsHandler = require(path.join(__dirname, './handlers/alerts-events-handler'))
const AuditEventsHandler = require(path.join(__dirname, './handlers/audit-events-handler'))
const AccessEventsHandler = require(path.join(__dirname, './handlers/access-events-handler'))
const CheckAccessHandler = require(path.join(__dirname, './handlers/check-access-handler'))
const NotificationEventsHandler = require(path.join(__dirname, './handlers/notification-events-handler'))
const TzHandler = require(path.join(__dirname, './handlers/tz-handler'))
const devUpdater = require(path.join(__dirname, './util/device-status-updater'))
const LuaLoader = require(path.join(__dirname, './util/lua-loader'))
const { MqttIntelHandlerAll, MqttIntelHandlerError } = require(path.join(__dirname, './util/mqtt-intel-handlers'))
const replicator = require(path.join(__dirname, './util/replicator'))
const ReplicaQueueCleaner = require(path.join(__dirname, './util/replica-queue-cleaner'))
const HardwareEventsHandler = require('./handlers/hardware-events-handler')

// Configure logging
intel.config({
  formatters: {
    console: {
      format: '%(date)s %(name)s %(levelname)s: %(message)s',
      datefmt: '%d.%m.%Y %H:%M:%S-%L',
      colorize: true
    },
    mqtt: {
      format: '%(date)s %(name)s %(levelname)s: %(message)s',
      datefmt: '%d.%m.%Y %H:%M:%S-%L',
    }
  },
  handlers: {
    console: {
      class: intel.handlers.Console,
      formatter: 'console',
      level: config.log_level ? intel[config.log_level] : intel.ALL
    },
    mqtt_all: {
      class: MqttIntelHandlerAll,
      formatter: 'mqtt',
      level: intel.ALL
    },
    mqtt_error: {
      class: MqttIntelHandlerError,
      formatter: 'mqtt',
      level: intel.WARNING
    }
  },
  loggers: {
    'DISPATCHER': {
      handlers: ['console', 'mqtt_all', 'mqtt_error'],
      level: intel.ALL
    }
  }
})

const log = intel.getLogger('DISPATCHER')
log.info(`Current console log level: ${config.log_level}`)

// Необработанные исключения
process.on("unhandledRejection", async (err) => {
  log.error("Promise.reject:" + err.message + (err.stack ? err.stack : err));
});
process.on('uncaughtException', async function (err) {
  log.error("System error: " + err.message + (err.stack ? err.stack : err))
  setTimeout(() => {
    process.exit(1)
  }, 1000)
});

// Load lua scripts
LuaLoader.loadScripts()
  .then(loaded => {
    Object.keys(loaded).forEach(item => {
      log.debug(`${item} -> ${loaded[item]}`)
    })

    log.info(`Initializing replicator`)
    replicator.init()

    log.info('Initializing devices status updater')
    devUpdater.start()

    log.info(`Connecting to MQTT server ${config.mqtt_server}`)
    const client = mqtt.connect(config.mqtt_server)
    const accessHandler = new AccessEventsHandler(client)

    const mTopicHandlers = new Map()
    mTopicHandlers.set('/' + config.serial + config.hardware_events_topic, new HardwareEventsHandler())
    mTopicHandlers.set('/' + config.serial + config.alerts_events_topic, AlertsEventsHandler)
    mTopicHandlers.set('/' + config.serial + config.audit_events_topic, new AuditEventsHandler())
    mTopicHandlers.set('/' + config.serial + config.access_events_topic, accessHandler)
    mTopicHandlers.set('/' + config.serial + '/check_access/request', new CheckAccessHandler(client))
    mTopicHandlers.set('/' + config.serial + config.notification_events_topic, new NotificationEventsHandler())
    mTopicHandlers.set('/' + config.serial + config.ext_hook_res_topic, { handleEvent: event => accessHandler.handleExtHook(event) })
    const tzHandler = new TzHandler(client)
    TzHandler.TOPICS.forEach(topic => mTopicHandlers.set(topic, tzHandler))

    client.on('message', async (topic, message) => {
      const handler = mTopicHandlers.get(topic)
      if (handler) {
        try {
          const event = JSON.parse(message.toString())
          await handler.handleEvent(event)
        } catch(err) {
          log.error(`Error processing message "${message}" from topic "${topic}": ${err.message} ${err.stack ? err.stack : ""}`)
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

    // Cleanup replication queue
    const cleaner = new ReplicaQueueCleaner()
    cleaner.startCleanup()
  })
  .catch(err => {
    log.error(`Error loading lua scripts: ${err.message}`)
  })
