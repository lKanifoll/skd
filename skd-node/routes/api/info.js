const router = require('express').Router()
const intel = require('intel')
const config = require('config')
const os = require('os')

router.get('/', (_req, res) => {
  const log = intel.getLogger('REST.API.INFO.GET')

  log.debug('Getting controller info')

  res.status(200).json({
    serial: config.serial,
    current_time: new Date().getTime(),
    memory_usage: Math.round(100*(os.totalmem() - os.freemem())/os.totalmem()),
    cpu_load: Math.round(100*os.loadavg()[0])
  })
})

module.exports = router
