const express = require('express')
const intel = require('intel')
const router = express.Router()

router.get('/', (req, res) => {
  const log = intel.getLogger('REST.API.SKD_MODULES_LIST.GET')
  log.info('Getting SKD Modules')
  res.status(200).json(['U modules here'])
})

router.get('/', (req, res) => {
  const log = intel.getLogger('REST.API.SKD_MODULES.POST')
  log.info('Write new SKD Modules')
  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router