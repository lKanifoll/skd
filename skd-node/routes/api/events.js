const router = require('express').Router()
const intel = require('intel')
const validator = require('validator')
const { DateTime, FixedOffsetZone } = require('luxon')

/**
 * Get events by time interval
 */
router.get('/', (req, res) => {
  const log = intel.getLogger('REST.API.EVENTS.GET')

  const zone = FixedOffsetZone.instance(process.env.TZ_OFFSET)
  const from = DateTime.fromMillis(req.query.from).setZone(zone)
  let to     = '+inf'
  if (req.query.to !== undefined) { to = req.query.to }
  log.debug(`Getting events from ${from.toFormat('dd.MM.yyyy HH:mm:ss')} to ${req.query.to ? DateTime.fromMillis(req.query.to).setZone(zone).toFormat('dd.MM.yyyy HH:mm:ss') : to}`)
  req.EventModel.findByTimeInterval(req.query.from, to, req.query.page_size, req.query.cursor || '')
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

  const zone = FixedOffsetZone.instance(process.env.TZ_OFFSET)
  const from = DateTime.fromMillis(req.query.from).setZone(zone)
  let to     = '+inf'
  if (req.query.to !== undefined) { to = req.query.to }
  log.debug(`Getting events count from ${from.toFormat('dd.MM.yyyy HH:mm:ss')} to ${req.query.to ? DateTime.fromMillis(req.query.to).setZone(zone).toFormat('dd.MM.yyyy HH:mm:ss') : to}`)


  if (req.query.user_type) {
    req.EventModel.userCount(req.query.from, to, req.query.user_type)
      .then(count => {
        log.debug(`Found ${count} ${req.EventModel.TYPE} events`)
        res.status(200).json({ count })
      })
      .catch(err => {
        log.error(`Error counting events by time interval: ${err.message}`)
        res.status(500).json({ success: false, message: err.message })
      })

      return
  }

  req.EventModel.countByTimeInterval(req.query.from, to)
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

module.exports = router
