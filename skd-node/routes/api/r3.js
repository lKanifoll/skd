const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const R3Integration = require(path.join(__dirname, '../../nosql/r3-integration'))

router.get('/integration', (_req, res) => {
  const log = intel.getLogger('REST.API.R3.INTEGRATION.GET')
  R3Integration.read()
    .then(int => res.status(200).json(int.json()))
    .catch(err => {
      log.error(`Error getting R3 integration config: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

router.put('/integration', (req, res) => {
  const log = intel.getLogger('REST.API.R3.INTEGRATION.PUT')
  R3Integration.write(req.body)
    .then(() => res.status(200).json({ success: true, message: 'OK' }))
    .catch(err => {
      log.error(`Error setting R3 configuration: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

router.get('/config', (_req, res) => {
  const log = intel.getLogger('REST.API.R3.INTEGRATION.GET')
  R3Integration.getR3Config()
    .then(config => res.status(200).json(JSON.parse(config)))
    .catch(err => {
      log.error(`Error getting R3 configuration: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

router.put('/config', (req, res) => {
  const log = intel.getLogger('REST.API.R3.CONFIG.PUT')
  R3Integration.getR3Config(req.config)
    .then(() => res.status(200).json({ success: true, message: 'OK' }))
    .catch(err => {
      log.error(`Error setting R3 configuration: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

module.exports = router
