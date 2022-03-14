const router = require('express').Router()
const intel = require('intel')
const DeviceManagement = require('../../libraries').DeviceManagement


router.post('/send_event', (req,res) => {
  const log = intel.getLogger('REST.API.DEVICE_MANAGEMENT.SEND_EVENT')

  DeviceManagement.sendDeviceEvent(req.body)
    .then(() => {
      // res.sendStatus(200)
      res
        .status(200)
        .json({ success: true, message: 'event sent' })
    })
    .catch(err => {
      log.error(`Error sending device event: ${err.message}`)
      res
        .status(err.status || 500)
        .json({ success: false, message: err.message })
    })
})

router.post('/send_pass_event', (req, res) => {
  const log = intel.getLogger('REST.API.DEVICE_MANAGEMENT.SEND_PASS_EVENT')

  DeviceManagement.sendPassEvent(req.body)
    .then(() => {
      res
        .status(200)
        .json({ success: true, message: 'pass event sent' })
    })
    .catch(err => {
      log.error(`Error sending device pass event: ${err.message}`)
      res
        .status(err.status || 500)
        .json({ success: false, message: err.message })
    })
})

module.exports = router
