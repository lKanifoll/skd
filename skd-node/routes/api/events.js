const router = require('express').Router()
const intel = require('intel')
const validator = require('validator')

/**
 * Get events by time interval
 */
router.get('/', (req, res) => {
  const log = intel.getLogger('REST.API.EVENTS.GET')

  const from = new Date(req.query.from)
  let to     = '+inf'
  if (req.query.to) {
    to = new Date(req.query.to).getTime()
  }
  log.debug(`Getting events from ${from.toLocaleString()} to ${to}`)
  req.EventModel.findByTimeInterval(from.getTime(), to, req.query.page_size, req.query.cursor || '')
    .then(search => {
      log.debug(`Sending ${search.events.length} events`)
      search.events = search.events.map(event => event.json())
      res.status(200).json(search)
    })
    .catch(err => {
      log.error(`Error getting events by time interval: ${err.message}`)
      res.status(500).json({ success: false, message: err.message})
    })
})

/**
 * Get known events types
 */
router.get('/types', (req, res) => {
  res.status(200).json(req.EventModel.EVENTS_DESCRIPTION)
})

/**
 * Get events count for time interval
 */
router.get('/count', (req, res) => {
  const log = intel.getLogger('REST.API.EVENTS.GET_COUNT')
  const from = new Date(req.query.from)
  let to     = '+inf'
  if (req.query.to) {
    to = new Date(req.query.to).getTime()
  }
  log.debug(`Getting events count from ${from.toLocaleString()} to ${to}`)

  req.EventModel.countByTimeInterval(from.getTime(), to)
    .then(count => {
      log.debug(`Found ${count} ${req.EventModel.TYPE} events`)
      res.status(200).json({ count })
    })
    .catch(err => {
      log.error(`Error counting events by time interval: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Get event by UUID
 */
router.get('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.EVENTS.GET.${req.params.uuid}`)

  if (!validator.isUUID(req.params.uuid)) {
    const message = `"${req.params.uuid}" is not a valid UUID`
    log.error(`Error sending event: ${message}`)
    res.status(400).json({ success: false, message: `"${req.params.uuid}" is not a valid UUID` })
    return
  }

  req.EventModel.findById(req.params.uuid)
    .then(event => {
      if (event) { res.status(200).json(event.json()) }
      else { res.status(404).json({ success: false, message: `Event ${req.params.uuid} does not exist` }) }
    })
    .catch(err => {
      log.error(`Error searching for event ${req.params.uuid}: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Delete events in time interval
 */
router.delete('/', (req, res) => {
  const log = intel.getLogger('REST.API.EVENTS.DELETE')

  const from = new Date(req.query.from)
  let to     = new Date()
  if (req.query.to) {
    to = new Date(req.query.to)
  }
  log.debug(`Deleting events from ${from.toLocaleString()} to ${to.toLocaleString()}`)
  req.EventModel.deleteByTimeInterval(from.getTime(), to.getTime())
    .then(number => {
      log.info(`Successfully deleted ${number} events`)
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      log.error(`Error deleting events from ${from.toLocaleString()} to ${to.toLocaleString()}: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Delete event by UUID
 */
router.delete('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.EVENTS.DELETE.${req.params.uuid}`)

  log.debug(`Deleting event ${req.params.uuid}`)
  req.EventModel.findById(req.params.uuid)
    .then(event => {
      if (event) {
        return event.delete().then(() => {
          log.debug(`Event ${req.params.uuid} successfully deleted`)
          res.status(200).json({ success: true, message: 'OK' })
        })
      } else {
        res.status(404).json({ success: false, message: `Audit event ${req.params.uuid} does not exist` })
      }
    })
    .catch(err => {
      const status = err.status ? err.status : 500
      log.error(`Error deleting event ${req.params.uuid}: ${err.message}`)
      res.status(status).json({ success: false, message: err.message })
    })
})

module.exports = router
