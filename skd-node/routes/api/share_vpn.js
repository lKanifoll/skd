const router = require('express').Router()
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')

const log = intel.getLogger('REST.API.VPN')
const cmdTopic = '/' + config.serial + config.vpn_cmd
const eventsTopic = '/' + config.serial + config.vpn_events

const client = mqtt.connect(config.mqtt_server)
client.on('error', err => log.error(`MQTT error: ${err.message}`))
client.on('connect', () => {
  log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
  client.subscribe(eventsTopic, err => {
    if (err) { log.error(`Error subscribing to "${eventsTopic}": ${err.message}`) }
  })
})

let status = 'DISCONNECTED'
let error = ''

let connHandlers = []
client.on('message', (_topic, message) => {
  try {
    const event = JSON.parse(message)
    if (event.type === 'CONN_STRING') {
      connHandlers.forEach(handler => {
        handler(event.controller, event.connection_string)
      })
    } else if (event.type === 'STATUS') {
      if (status !== 'CONNECTED' && event.status === 'CONNECTED') {
        log.info(`Successfully connected to VPN`)
      }
      status = event.status
      error = event.error_status || ''
    }
  } catch (err) {
    log.error(`Error processing VPN event: ${err.message}`)
  }
})

process.on('SkdClose', () => client.end())

router.get('/status', (_req, res) => {
  client.publish(cmdTopic, JSON.stringify({ type: 'status' }), { qos: 2 })
  res.status(200).json({ status, error_status: error })
})

router.get('/', (req, res) => {
  let timer = null
  // HAL response handler
  const handler = (serial, connStr) => {
    if (serial === req.query.serial) {
      clearTimeout(timer)
      connHandlers = connHandlers.filter(item => item !== handler)
      log.info(`Sending VPN connection string "${connStr}" for "${req.query.serial}"`)
      res.status(200).json({ connection_string: connStr })
    }
  }
  // Setup HAL response timeout timer
  timer = setTimeout(() => {
    connHandlers = connHandlers.filter(item => item !== handler)
    const message = `Error getting VPN connection string for ${req.query.serial}: HAL response timeout expired`
    log.error(message)
    res.status(500).json({ success: false, message })
  }, 5000)
  connHandlers.push(handler)

  log.info(`Requesting connectiong string for "${req.query.serial}"`)
  client.publish(cmdTopic, JSON.stringify({ type: 'GEN_CONN_STRING', controller: req.query.serial }), { qos: 2 })
})

router.post('/', (req, res) => {
  if (status !== 'DISCONNECTED') {
    const message = 'Error connecting to VPN: already connected or connecting!'
    log.error(message)
    res.status(409).json({ success: false, message })
    return
  }

  log.info(`Connecting to VPN by key: ${req.body.connection_string}`)
  status = 'CONNECTING'
  error = ''
  client.publish(cmdTopic, JSON.stringify({ type: 'CONNECT', connection_string: req.body.connection_string }), { qos: 2 })

  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router
