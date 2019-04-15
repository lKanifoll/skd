const router = require('express').Router()
const config = require('config')
const intel = require('intel')
const mqtt = require('mqtt')
const path = require('path')
const validator = require('validator')
const DeviceSearchModel = require(path.join(__dirname, '../../nosql/device-search'))

const log = intel.getLogger('REST.API.DEVICE_SEARCH')
const cmdTopic = '/' + config.serial + config.device_search_cmd
const eventsTopic = '/' + config.serial + config.device_search_events

// Search state
let currentSearch = null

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
      if (event.status === 'STOPPED' && currentSearch !== null) {
        clearTimeout(currentSearch.timer)
        currentSearch = null
      }
      queue.forEach(handler => handler(event))
      queue = []
      return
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

function checkInterface(interface) {
  if (!interface) { return true }

  if (interface.start_addr && interface.stop_addr && parseInt(interface.start_addr, 10) > parseInt(interface.stop_addr, 10)) {
    return true
  }

  return false
}

/**
 * Execute device search command
 */
router.post('/', (req, res) => {
  log.info(`Got device search command ${req.body.command}`)

  if (req.body.command === 'STOP') {
    client.publish(cmdTopic, JSON.stringify({ type: req.body.command }), { qos: 2 })
    res.status(200).json({ success: true, message: 'OK' })
    return
  }

  if ((req.body.if1 && !checkInterface(req.body.if1)) || (req.body.if2 && !checkInterface(req.body.if2))) {
    const message = `Start address can't be bigger than stop address`
    log.error(`Error executing command: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  if (currentSearch !== null) {
    res.status(200).json({ success: true, message: 'OK' })
    return
  }

  if (!req.body.if1 && !req.body.if2) {
    req.body.if1 = req.body.if2 = { start_addr: 1, stop_addr: 126 }
  }

  const ts = new Date().getTime()
  currentSearch = {
    timestamp: ts,
    if1: req.body.if1,
    if2: req.body.if2,
    timer: null
  }

  const startSearch = () => {
    // Setup search timeout
    currentSearch.timer = setTimeout(() => {
      currentSearch = null
    }, 40000)

    const command = {
      type: req.body.command,
      if1: req.body.if1,
      if2: req.body.if2,
    }
    client.publish(cmdTopic, JSON.stringify(command), { qos: 2 })

    res.status(200).json({ success: true, message: 'OK' })
  }

  DeviceSearchModel.clearSearch(ts)
    .then(() => {
      startSearch()
    })
    .catch(err => {
      log.error(`Error clearing old search results: ${err.message}`)
      startSearch()
    })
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
