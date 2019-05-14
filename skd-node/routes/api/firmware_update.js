const router = require('express').Router()
const intel = require('intel')
const fs = require('fs')
const path = require('path')

const log = intel.getLogger('REST.API.FIRMWARE_UPDATE')
const updateFilePath = path.join(__dirname, '../../firmware.update')
let status = 'STOPPED'

router.get('/', (_req, res) => {
  res.status(200).json({ status: status })
})

router.post('/', (req, res) => {
  log.info(`Received request for firmware udpate, update file size = ${req.body.update_file.length}`)
  if (status === 'STARTED') {
    log.warning(`Firmware update is already in progress, skipping new request`)
    res.status(409).json({ success: false, message: 'Firmware update already started' })
    return
  } else {
    status = 'STARTED'
    log.debug(`Writing update file`)
    fs.writeFile(updateFilePath, Buffer.from(req.body.update_file, 'base64'), err => {
      if (err) {
        status = 'STOPPED'
        const message = `Error writing update file on disk: ${err.message}`
        log.error(message)
        res.status(500).json({ success: false, message })
        return
      }

      setTimeout(() => {
        log.debug('Firmware update stopped')
        status = 'STOPPED'
      }, 10000)

      log.info(`Firmware update successfully started`)
      res.status(200).json({ success: true, message: 'OK' })
    })
  }
})

module.exports = router
