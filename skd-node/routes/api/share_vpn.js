const router = require('express').Router()
const intel = require('intel')

const log = intel.getLogger('REST.API.VPN')

router.get('/', (_req, res) => {
  const connStr = 'test_vnp_connection_string'
  log.info(`Sending VPN connection string: ${connStr}`)
  res.status(200).json({ connection_string: connStr })
})

router.post('/', (req, res) => {
  log.info(`Connecting to VPN by string: ${req.body.connection_string}`)
  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router
