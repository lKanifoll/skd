const router = require('express').Router()
const intel = require('intel')
const Client = require('node-ssdp').Client
const request = require('request')
const config = require('config')
const xml = require('fast-xml-parser')

const log = intel.getLogger('REST.API.CTLS_SEARCH')
const client = new Client({ reuseAddr: true })

let searching = false
let searchResults = []
let timer = null

client.on('response', (headers, _statusCode, _rinfo) => {
  if (!headers.LOCATION || !headers.USN) { return }

  if (headers.USN.indexOf('uuid:' + config.upnp_udn_prefix) !== 0) { return }
  request.get(headers.LOCATION, (err, request, body) => {
    if (err || request.statusCode !== 200) { return }
    // Parse UPnP device description
    const address = (new URL(headers.LOCATION)).hostname
    log.debug(`Got UPnP device description from ${address}`)
    try {
      // Skip duplicates
      if (searchResults.find(ctl => ctl.address === address) !== undefined) { return }
      const info = xml.parse(body, { parseTrueNumberOnly: true }).root.device
      // Skip ourselves
      if (info.serialNumber == config.serial) { return }
      log.info(`Found SKD controller ${info.friendlyName}:${info.serialNumber}`)
      searchResults.push({
        address: address,
        udn: info.UDN,
        name: info.friendlyName,
        serial: info.serialNumber,
        description: info.modelDescription,
        model: info.modelNumber
      })
    } catch (err) {
      log.warning(`Error parsing UPnP device "${address}" description: ${err.message}`)
    }
  })
})

router.get('/status', (_req, res) => {
  searching ?
    res.status(200).json({ status: 'STARTED' }) :
    res.status(200).json({ status: 'STOPPED' })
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
    client.search('upnp:rootdevice')
    timer = setTimeout(() => {
      log.info('Stopping controllers search')
      client.stop()
      searching = false
      timer = null
    }, 10000)
  } else { // STOP
    if (searching) {
      log.info('Stopping controllers search')
      searching = false
      client.stop()
      clearTimeout(timer)
      timer = null
    }
    res.status(200).json({ success: true, message: 'OK' })
  }
})

module.exports = router
