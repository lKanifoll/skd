const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const validator = require('validator')
const DeviceModel = require(path.join(__dirname, '../../nosql/device'))

/**
 * Returns all devices in system [{device}, ...]
 */
router.get('/', (_req, res) => {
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

/**
 * Get device by UUID
 */
router.get('/:uuid', (req, res) => {
  const log = intel.getLogger(`SERVER.API.DEVICES.GET.${req.params.uuid}`)

  if (!validator.isUUID(req.params.uuid)) {
    res.status(400).json({ success: false, message: `${req.params.uuid} is not valid UUID`})
    return
  }

  DeviceModel.findById(req.params.uuid)
    .then(device => {
      if (device) {
        res.status(200).json(device.json())
      } else {
        res.status(404).json({ success: false, message: `Device with UUID ${req.params.uuid} was not found`})
      }
    })
    .catch(err => {
      log.error(`Error getting device ${req.params.uuid}: ${err.message}`)
      res.status(500).json({ success: false, message: err.message})
    })
})

/**
 * Modify device data
 */
router.put('/:uuid', (req, res) => {
  const log = intel.getLogger(`SERVER.API.DEVICE.PUT.${req.params.uuid}`)

  if (!validator.isUUID(req.params.uuid)) {
    res.status(400).json({ success: false, message: `${req.params.uuid} is not valid UUID`})
    return
  }

  if (!req.param.uuid !== req.body.uuid) {
    const message = `UUID from path (${req.param.uuid}) and body (${req.body.uuid}) mismatch!`
    log.error(message)
    res.status(400).json({ success: false, message: message })
  }

  DeviceModel.findById(req.params.uuid)
    .then(device => {
      if (device) {
        const data = req.body
        if (data.controller === device.controller && data.address === device.address) {
          device.update(data).then(() => { res.status(200).json({ success: true }) })
        } else {
          const message = `Device params 'controller' and 'address' can't be changed from this API`
          log.error(message)
          res.status(400).json({ success: false, message: message })
        }
      } else {
        res.status(404).json({ success: false, message: `Device with UUID ${req.params.uuid} was not found`})
      }
    })
    .catch(err => {
      log.error(`Error modifying device ${req.parms.uuid}: ${err.message}`)
      res.status(500).json({ success: false, message: err.message})
    })
})

router.delete('/:uuid', (_req, res) => {
  res.status(501).json({ success: false, message: 'Method not implemented yet' })
})

module.exports = router
