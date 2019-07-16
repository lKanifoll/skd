const router = require('express').Router()
const intel = require('intel')
const upnp = require('node-upnp-utils')
const config = require('config')

const log = intel.getLogger('REST.API.CTLS_SEARCH')

let searching = false
let searchResults = []
let timer = null

upnp.on('added', device => {
  try {
    const info = device.description.device
    if (info.UDN.indexOf('uuid:' + config.upnp_udn_prefix) === 0) {
      log.debug(`Found SKD controller ${info.friendlyName}`)
      searchResults.push({
        address: device.address,
        udn: info.UDN,
        name: info.friendlyName,
        serial: info.serialNumber
      })
    }
  } catch (err) {
    log.warn(`Error while parsing UPnP search resutls: ${err.message}`)
  }
})

upnp.on('error', err => {
  log.warn(`UPnP error: ${err.message}`)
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
  log.debug(`Got search command: ${req.body.command}`)
  if (req.body.command === 'START') {
    if (searching) {
      return res.status(409).json({ success: false, message: 'Controller search is already in progress' })
    }

    log.info('Starting controllers search')

    searchResults = []
    searching = true
    upnp.startDiscovery()
    timer = setTimeout(() => {
      log.info('Stopping controllers search')
      upnp.stopDiscovery(() => { searching = false })
      timer = null
    }, 10000)
  } else {
    if (searching) {
      log.info('Stopping controllers search')
      searching = false
      upnp.stopDiscovery(() => { res.status(200).json({ success: true, message: 'OK' }) })
      clearTimeout(timer)
      timer = null
    } else {
      res.status(200).json({ success: true, message: 'OK' })
    }
  }
})

module.exports = router
