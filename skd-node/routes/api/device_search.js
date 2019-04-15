const router = require('express').Router()
const config = require('config')
const intel = require('intel')
const genUuid = require('uuid/v1')
const mqtt = require('mqtt')
const path = require('path')
const validator = require('validator')
const DeviceSearchModel = require(path.join(__dirname, '../../nosql/device-search'))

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

    // Add new found device
    if (event.type === 'FOUND') {
      DeviceSearchModel.addFoundDevice(event.timestamp, event.device)
        .catch(err => { log.error(`Error adding newly found device, event: ${message}, error: ${err}`) })
      return
    }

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
 * Get last or current search results
 */
router.get('/', (_req, res) => {
  DeviceSearchModel.readFoundDevices()
    .then(devices => {
      res.status(200).json(devices.map(device => device.json()))
    })
    .catch(err => {
      res.status(500).json({ success: false, message: err.message })
    })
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

  if (req.body.start_addr && req.body.stop_addr && parseInt(req.body.start_addr, 10) > parseInt(req.body.stop_addr)) {
    const message = `Start address (${req.body.start_addr}) can't be bigger than stop address (${req.body.stop_addr})`
    log.error(`Error executing command: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  const id = genUuid()

  // Setup command response timeout
  const timer = setTimeout(() => {
    delete handlers[id]
    res.status(500).json({ success: false, message: 'Internal operation timeout expired' })
  }, 10000)

  // Setup response handler
  handlers[id] = event => {
    if (event.type === req.body.command) {
      if (event.type === 'START') {
        log.info(`Clearing search results older than ${event.timestamp}`)
        DeviceSearchModel.clearSearch(event.timestamp)
          .catch(err => { log.error(`Error clearing old search results: ${err.message}`) })
      }
      clearTimeout(timer)
      delete handlers[id]
      if (event.success) {
        res.status(200).json({ success: true, message: 'OK' })
      } else {
        res.status(500).json({ success: false, message: event.messasge })
      }
    }
  }

  const command = {
    req_id: id,
    type: req.body.command,
    start_addr: req.body.command.start_addr || 1,
    stop_addr: req.body.command.stop_addr ||  126
   }

  client.publish(cmdTopic, JSON.stringify(command), { qos: 2 })
})

/**
 * Save device from search results to main db
 */
router.post('/save/:address', (req, res) => {
  log.info(`Saving new device to system: ${req.params.address} as ${req.body.uuid}`)

  if (!validator.isUUID(req.body.uuid)) {
    const message = `${req.body.uuid} is not a valid UUID`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }

  req.body.address = req.params.address
  DeviceSearchModel.saveFoundDevice(req.body)
    .then(() => {
      log.info(`Successfully saved device ${req.params.address} as ${req.body.uuid}`)
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error saving device ${req.params.address}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

module.exports = router
