const router = require('express').Router()
const intel = require('intel')
const config = require('config')

router.get('/', (_req, res) => {
  const log = intel.getLogger('REST.API.INFO.GET')

  log.debug('Getting controller info')

  res.status(200).json({ serial: config.serial, current_time: new Date().getTime() })
})

module.exports = router
