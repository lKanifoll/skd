const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const validator = require('validator')

const AuditEventModel = require(path.join(__dirname, '../../nosql/audit-event'))

/**
 * Get audit events by time interval
 */
router.get('/', (req, res) => {
  const log = intel.getLogger('SERVER.API.AUDIT.GET')

  const from = new Date(req.query.from*1000)
  const to   = new Date(req.query.to*1000)
  log.debug(`Getting events from ${from.toLocaleString()} to ${to.toLocaleString()}`)
  AuditEventModel.findByTimeInterval(req.query.from, req.query.to)
    .then(events => {
      log.debug(`Sending ${events.length} audit events`)
      res.status(200).json(events.map(event => event.json()))
    })
    .catch(err => {
      log.error(`Error getting events by time interval: ${err.message}`)
      res.status(500).json({ success: false, message: err.message})
    })
})

/**
 * Get audit event by UUID
 */
router.get('/:uuid', (req, res) => {
  const log = intel.getLogger(`SERVER.API.AUDIT.GET.${req.params.uuid}`)

  if (!validator.isUUID(req.params.uuid)) {
    const message = `"${req.params.uuid}" is not a valid UUID`
    log.error(`Error sending event: ${message}`)
    res.status(400).json({ success: false, message: `"${req.params.uuid}" is not a valid UUID` })
    return
  }

  AuditEventModel.findById(req.params.uuid)
    .then(event => {
      if (event) { res.status(200).json(event.json()) }
      else { res.status(404).json({ success: false, message: `Event ${req.params.uuid} does not exist` }) }
    })
    .catch(err => {
      log.error(`Error searching for audit event ${req.params.uuid}: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Delete audit events in time interval
 */
router.delete('/', (req, res) => {
  const log = intel.getLogger('SERVER.API.AUDIT.DELETE')

  const from = new Date(req.query.from*1000)
  const to = new Date(req.query.to*1000)
  log.debug(`Deleting events from ${from.toLocaleString()} to ${to.toLocaleString()}`)
  AuditEventModel.deleteByTimeInterval(req.query.from, req.query.to)
    .then(number => {
      log.info(`Successfully deleted ${number} events`)
      res.status(200).json({ success: true })
    })
    .catch(err => {
      log.error(`Error deleting events from ${from.toLocaleString()} to ${to.toLocaleString()}: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Delete audit event by UUID
 */
router.delete('/:uuid', (req, res) => {
  const log = intel.getLogger(`SERVER.API.AUDIT.DELETE.${req.params.uuid}`)

  log.debug(`Deleting event ${req.params.uuid}`)
  AuditEventModel.findById(req.params.uuid)
    .then(event => {
      if (event) {
        return event.delete().then(() => {
          log.debug(`Event ${req.params.uuid} successfully deleted`)
          res.status(200).json({ success: true })
        })
      } else {
        res.status(404).json({ success: false, message: `Audit event ${req.params.uuid} does not exist` })
      }
    })
    .catch(err => {
      log.error(`Error deleting event ${req.params.uuid}: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

module.exports = router
