const router = require('express').Router()
const config = require('config')
const intel = require('intel')
const genUuid = require('uuid/v1')
const mqtt = require('mqtt')

const log = intel.getLogger('REST.API.DEVICE_SEARCH')
const cmdTopic = '/' + config.serial + config.device_search_cmd
const eventsTopic = '/' + config.serial + config.device_search_events

// Configure MQTT
const client = mqtt.connect(config.mqtt_server)
client.on('connect', () => {
  log.info(`Successfully connected to mqtt server "${config.mqtt_server}"`)
  client.subscribe(eventsTopic, err => {
    if (err) {
      log.error(`Error subscribing to device search events topic "${eventsTopic}": ${err}`)
    }
  })
})

client.on('error', err => {
  log.error(`MQTT error: ${err}`)
})

let queue = []
const handlers = {}
client.on('message', (_topic, message) => {
  try {
    const event = JSON.parse(message)

    // Send status to all the needy
    if (event.type === 'STATUS') {
      queue.forEach(handler => handler(event))
      queue = []
      return
    }

    // Handle address response
    const handler = handlers[event.req_id]
    if (handler) {
      handler(event)
    } else {
      log.warn(`Unhandled event: ${message}`)
    }
  } catch (err) {
    log.error(`Error handling event message: ${err.message}`)
  }
})

// Sanely close MQTT connection on exit
process.on('SkdClose', () => {
  client.end()
})

/**
 * Get device search operation status
 */
router.get('/status', (_req, res) => {
  log.debug(`Getting device search status`)

  let handler = null

  // Setup operation timeout
  let timer = setTimeout(() => {
    queue = queue.filter(item => item !== handler)
    res.status(500).json({ success: false, message: 'Internal operation timeout expired' })
  }, 10000)

  // Setup reply handler
  handler = event => {
    if (event.type === 'STATUS') {
      log.debug(`Got device search status: ${event.status}`)
      clearTimeout(timer)
      queue = queue.filter(item => item !== handler)
      res.status(200).json({ status: event.status })
    }
  }
  queue.push(handler)

  client.publish(cmdTopic, JSON.stringify({ type: 'STATUS' }), { qos: 2 })
})

/**
 * Execute device search command
 */
router.post('/', (req, res) => {
  log.info(`Got device search command ${req.body.command}`)

  const id = genUuid()

  // Setup command response timeout
  const timer = setTimeout(() => {
    delete handlers[id]
    res.status(500).json({ success: false, message: 'Internal operation timeout expired' })
  }, 10000)

  // Setup response handler
  handlers[id] = event => {
    if (event.type === req.body.command) {
      clearTimeout(timer)
      delete handlers[id]
      if (event.success) {
        res.status(200).json({ success: true, message: 'OK' })
      } else {
        res.status(500).json({ success: false, message: event.messasge })
      }
    }
  }

  client.publish(cmdTopic, JSON.stringify({ req_id: id, type: req.body.command }), { qos: 2 })
})

module.exports = router
