const router = require('express').Router()
const ct = require('countries-and-timezones')
const fs = require('fs')
const intel = require('intel')
const genUuid = require('uuid/v1')
const path = require('path')
const configurator = require(path.join(__dirname, '../../util/configurator'))

const tz = ct.getAllTimezones()
const log = intel.getLogger('REST.API.DATE_TIME')

/**
 * Get current date/time and timezone
 */
router.get('/', (_req, res) => {
  fs.readFile('/etc/timezone', (err, data) => {
    if (err) {
      log.error(`Error getting current timezone from '/etc/timezone': ${err}`)
      res.status(500).json({ success: false, message: err })
      return
    }

    res.status(200).json({ timestamp: (new Date).getTime(), timezone: data.toString().trim() })
  })
})

/**
 * Set current date/time and timezone
 */
router.post('/', (req, res) => {
  if (Object.keys(tz).find(zone => zone.name === req.timezone) === undefined) {
    message = 'Invalid timezone'
    log.error(`Error setting date/time: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  const id = genUuid()
  const timer = setTimeout(() => {
    log.error(`Error setting date/time: Timeout expired`)
    configurator.removeHandler(id)
    res.status(500).json({ success: false, message: 'Internal timeout expired' })
  }, 2000)

  configurator.addHandler(id, reply => {
    clearTimeout(timer)
    configurator.removeHandler(id)
    if (reply.success) {
      res.status(200).json({ success: true, message: 'OK' })
    } else {
      log.error(`Error setting date/time: ${reply.message}`)
      res.status(500).json({ success: false, message: reply.message })
    }
  })

  const request = {
    type: 'DATE/TIME',
    req_id: id,
    timestamp: req.body.timestamp,
    timezone: req.body.timezone
  }
  configurator.sendRequest(request)
})

/**
 * Get supported timezones
 */
router.get('/timezones', (_req, res) => {
  const ret = Object.keys(tz).map(key => {
    return {
      name: tz[key].name,
      offset: tz[key].offsetStr
    }
  })

  res.status(200).json(ret)
})

module.exports = router
