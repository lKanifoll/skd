const router = require('express').Router()
const intel = require('intel')
const ErrorLoggerModel = require('../../nosql/error-logger')

/**
 * Get error logs from redis.
 */
router.get('/', async (_req, res) => {
  const log = intel.getLogger('REST.API.ERROR_LOGGER.GET')

  ErrorLoggerModel.getLogs().then(logs => {
    res.status(200).json(logs)
  }).catch(err => {
    log.error(`Error getting error logs: ${err.message}`)
    res.status(500).json({ success: false, message: err.message})
  })
})

module.exports = router