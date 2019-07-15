const router = require('express').Router()
const intel = require('intel')
const upnp = require('node-upnp-utils')
const config = require('config')
// const mqtt = require('mqtt')

const log = intel.getLogger('REST.API.CTLS_SEARCH')
// const eventsTopic = '/' + config.serial + config.controller_search_events
//
// const client = mqtt.connect(config.mqtt_server)
// client.on('error', err => log.error(`MQTT error: ${err.message}`))
// client.on('connect', () => {
//   log.info('Successfully connected to MQTT server' + config.mqtt_server)
//   client.subscribe(eventsTopic, err => {
//     if (err) { return log.error(`Error subscribing to "${eventsTopic}": ${err.message}`) }
//   })
// })

// Sanely close MQTT connection on exit
// process.on('SkdClose', () => {
//   client.end()
// })

const searching = false
let searchResults = []
let timer = null

upnp.on('add', device => {
  if (device.description.UDN.indexOf('uuid:' + config.upnp_udn_prefix) === 0) {
    log.debug(`Found SKD controller ${device.description.friendlyName}`)
    searchResults.push({ address: device.address, udn: device.description.UDN, name: device.description.friendlyName })
  }
})

upnp.on('error', err => {
  log.error(`UPnP error: ${err}`)
})

router.get('/status', (_req, res) => {
  res.status(200)
  searching ?
    res.json({ status: 'STARTED' }) :
    res.json({ status: 'STOPPED' })
})

router.get('/', (_req, res) => {
  res.status(200).json(searchResults)
})

router.post('/', (req, res) => {
  if (req.body.command === 'START') {
    if (searching) {
      return res.status(409).json({ success: false, message: 'Controller search is already in progress' })
    }

    searchResults = []
    searching = true
    upnp.startDiscovery()
    timer = setTimeout(() => {
      upnp.stopDiscovery()
      timer = null
    }, 10000)
  } else {
    if (searching) {
      searching = false
      upnp.stopDiscovery()
      clearTimeout(timer)
      timer = null
    }
    res.status(200).json({ success: true, message: 'OK' })
  }
})

module.exports = router
