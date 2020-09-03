const router = require('express').Router()
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')
const redis = require('redis')
const path = require('path')
const dataSyncMaster = require(path.join(__dirname, '../../util/data-sync-master'))
const replicator = require(path.join(__dirname, '../../util/replicator'))
const configurator = require(path.join(__dirname, '../../util/configurator'))

const log = intel.getLogger('REST.API.VPN')
const cmdTopic = '/' + config.serial + config.vpn_cmd
const eventsTopic = '/' + config.serial + config.vpn_events

let status = 'DISCONNECTED'
let error = ''
let connTimer = null

// Check if we are in cluster
const db = redis.createClient(config.redis_replica_queue)
db.on('error', err => log.critical(`Redis error: ${err.messsage}`))
db.llen('vpn_members', (err, res) => {
  if (err) { db.quit(); return log.error(`Error getting vpn members count: ${err}`) }
  if (res > 0) { status = 'CONNECTED' }
})

process.on('SkdClose', () => { client.end(); db.quit() })

// When we removed from VPN
replicator.on('removedFromVpn', () => { status = 'DISCONNECTED' })

// Configure MQTT client
const client = mqtt.connect(config.mqtt_server)
client.on('error', err => log.error(`MQTT error: ${err.message}`))
client.on('connect', () => {
  log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
  client.subscribe(eventsTopic, err => {
    if (err) { log.error(`Error subscribing to "${eventsTopic}": ${err.message}`) }
  })
})

let connHandlers = []
client.on('message', (_topic, message) => {
  try {
    const event = JSON.parse(message)
    if (event.type === 'CONN_STRING') {
      connHandlers.forEach(handler => {
        handler(event.controller, event.connection_string)
      })
    } else if (event.type === 'STATUS') {
      if (event.status === 'ACCEPTED') {
        // Add new controller to vpn list and sync data
        replicator.addReplicationMember(event.controller)
          .then(() => {
            dataSyncMaster.queueControllerSync(event.controller)
          })
          .catch(err => {
            log.error(`Error accepting new VPN member: ${err.message}`)
          })
        return
      }

      if (status !== 'CONNECTED' && event.status === 'CONNECTED') {
        log.info(`Successfully connected to VPN`)
        clearTimeout(connTimer)
        connTimer = null
      }
      status = event.status
      error = event.error_status || ''
    }
  } catch (err) {
    error = `Error handling VPN status: ${err.message}`
    log.error(`Error processing VPN event: ${err.message}`)
  }
})

router.get('/status', (_req, res) => {
  client.publish(cmdTopic, JSON.stringify({ type: 'status' }), { qos: 2 })
  res.status(200).json({ status, error_status: error })
})

router.get('/', async (req, res) => {

  // Check basic licence violation
  const maxSize = config.basic_licence_max_cluster_size || 8
  let haveViolation = configurator.is_basic_licence && replicator.vpn_members.length >= maxSize
  if (!configurator.is_basic_licence && replicator.vpn_members.length >= maxSize) {
    try {
      const licences = await new Promise((resolve, reject) => {
        db.hgetall('vpn_members_licence', (err, members) => {
          if (err) { reject(new Error(`Error reading vpn members licences: ${err}`)) }
          else { resolve(members || {}) }
        })
      })

      const keys = Object.keys(licences)
      haveViolation = keys.some(key => (licences[key] !== 'ENTERPRISE' && replicator.vpn_members.some(member => member === key)))
    } catch (err) {
      const message = `Error checking cluster licences: ${err.message}`
      log.error(`Error getting vpn connection string: ${message}`)
      return res.status(500).json({ success: false, message })
    }
  }

  if (haveViolation) {
    log.error('Error adding new controller to cluster: licence violation')
    res.status(400).json({ success: false, message: 'Нарушение условий лицензии: Достигнуто максимальное кол-во контроллеров в кластере' })
    return
  }

  let strTimer = null
  // HAL response handler
  const handler = (serial, connStr) => {
    if (serial === req.query.serial) {
      clearTimeout(strTimer)
      connHandlers = connHandlers.filter(item => item !== handler)
      log.info(`Sending VPN connection string "${connStr}" for "${req.query.serial}"`)
      res.status(200).json({ connection_string: connStr })
    }
  }
  // Setup HAL response timeout timer
  strTimer = setTimeout(() => {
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
  log.info(`Connecting to VPN by key: ${req.body.connection_string}`)
  status = 'CONNECTING'
  error = ''

  // HAL VPN connection response timeout
  connTimer = setTimeout(() => {
    status = 'ERROR'
    error = 'HAL connection response timeout'
    log.error(`Error connecting to VPN: ${error}`)
    connTimer = null
  }, 20000)
  client.publish(cmdTopic, JSON.stringify({ type: 'CONNECT', connection_string: req.body.connection_string }), { qos: 2 })

  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router
