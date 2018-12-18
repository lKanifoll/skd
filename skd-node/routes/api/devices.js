const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const DeviceModel = require(path.join(__dirname, '../../nosql/device'))

/**
 * Returns all devices in system [{device}, ...]
 */
router.get('/', (req, res) => {
  const log = intel.getLogger('SERVER.API.DEVICES.GET')

  DeviceModel.readAll()
    .then(devices => {
      res.status(200).json(devices.map(device => { return device.json() }))
    })
    .catch(err => {
      log.error(`Error getting devices: ${err}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

module.exports = router
