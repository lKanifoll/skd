const router = require('express').Router()
const path = require('path')
const intel = require('intel')
const OsdpLinesBackupModel = require(path.join(__dirname, '../../nosql/osdp-lines-backup'))

router.get('/', (_req, res) => {
  OsdpLinesBackupModel.read()
    .then(config => {
      res.status(200).json(config.json())
    })
    .catch(err => {
      const log = intel.getLogger('REST.API.OSDP_LINES_BACKUP.GET')
      log.error(`Error reading OSDP lines backup config: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

router.put('/', (req, res) => {
  const log = intel.getLogger('REST.API.OSDP_LINES_BACKUP.PUT')

  OsdpLinesBackupModel.update(req.body)
    .then(() => res.status(200).json({ success: true, message: 'OK' }))
    .catch(err => {
      log.error(`Error updating OSDP lines backup config: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

router.delete('/', (_req, res) => {
  OsdpLinesBackupModel.delete()
    .then(() => res.status(200).json({ success: true, message: 'OK' }))
    .catch(err => {
      const log = intel.getLogger('REST.API.OSDP_LINES_BACKUP.DELETE')
      log.error(`Error deleting OSDP lines backup config: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

module.exports = router