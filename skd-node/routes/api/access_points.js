const router = require('express').Router()
const intel = require('intel')
const validator = require('validator')
const path = require('path')
const RequestError = require(path.join(__dirname, '../../util/request-error'))
const EventSender = require(path.join(__dirname, '../../util/event-sender'))
const AccessPointModel = require(path.join(__dirname, '../../nosql/access-point'))

const sendAuditEvent = (eventType, point) => {
  // Send audit event
  EventSender.sendEvent({
    type: eventType,
    object_type: AccessPointModel.TYPE,
    object_id: point.uuid,
    object_name: point.name,
    author_id: 'admin',
    author_name: 'admin'
  })
}

/**
 * Get all access points in system
 */
router.get('/', (_req, res) => {
  const log = intel.getLogger('SERVER.API.ACCESS_POINT.GET')

  AccessPointModel.readAll()
    .then(points => {
      res.status(200).json(points.map(point => { return point.json() }))
    })
    .catch(err => {
      log.error(`Error reading access points data from db: ${err}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Get specified access point
 */
router.get('/:uuid', (req, res) => {
  const log = intel.getLogger(`SERVER.API.ACCESS_POINT.GET.${req.params.uuid}`)

  if (!validator.isUUID(req.params.uuid)) {
    const message = `Invalid UUID ${req.params.uuid}`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }

  AccessPointModel.findById(req.params.uuid)
    .then(point => {
      if (point) {
        res.status(200).json(point.json())
      } else {
        res.status(404).json({ success: false, message: `Access point with UUID ${req.params.uuid} does not exist` })
      }
    })
    .catch(err => {
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Add new access point
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('SERVER.API.ACCESS_POINT.POST')

  log.debug(`Creating new access point: ${JSON.stringify(req.body)}`)
  const point = new AccessPointModel(req.body)
  point.create()
    .then(() => {
      log.info(`Successfully added new access point ${JSON.stringify(point.json())}`)
      res.status(201).json({ success: true })

      // Send audit event
      sendAuditEvent(EventSender.EVENT_TYPE_CREATE, point)
    })
    .catch(err => {
      if (err.status) { res.status(err.status) }
      else { res.status(500) }
      log.error(`Error posting new access_point: ${err.message}`)
      res.json({ success: false, message: err.message })
    })
})

/**
 * Modify access point
 */
router.put('/:uuid', (req, res) => {
  const log = intel.getLogger('SERVER.API.ACCESS_POINT.PUT')

  if (!validator.isUUID(req.params.uuid)) {
    const message = `${req.params.uuid} is not valid UUID`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }

  if (req.params.uuid !== req.body.uuid) {
    const message = `UUID from path (${req.params.uuid}) and body (${req.body.uuid}) mismatch!`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }

  AccessPointModel.findById(req.params.uuid)
    .then(point => {
      if (point) {
        log.debug(`Updating access point ${req.params.uuid} with: ${JSON.stringify(req.body)}`)
        return point.update(req.body).then(() => point)
      } else {
        return Promise.reject(new RequestError(404, `Access point ${req.params.uuid} does not exist`))
      }
    })
    .then(point => {
      log.debug(`Successfully updated access point ${req.params.uuid}`)
      res.status(200).json({ success: true })

      // Send audit event
      sendAuditEvent(EventSender.EVENT_TYPE_MODIFY, point)
    })
    .catch(err => {
      if (err.status) { res.status(err.status) }
      else { res.status(500) }
      log.error(`Error modifying access point ${req.params.uuid}: ${err.message}`)
      res.json({ success: false, message: err.message })
    })
})

/**
 * Delete access point
 */
router.delete('/:uuid', (req, res) => {
  const log = intel.getLogger(`SERVER.API.ACCESS_POINT.${req.params.uuid}`)

  if (!validator.isUUID(req.params.uuid)) {
    const message = `${req.params.uuid} is not valid UUID`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }

  log.debug(`Deleting access point ${req.params.uuid}`)

  AccessPointModel.findById(req.params.uuid)
    .then(point => {
      if (point) {
        return point.delete().then(() => point)
      } else {
        return Promise.reject(new RequestError(404, `Access point ${req.params.uuid} does not exist`))
      }
    })
    .then(point => {
      res.status(200).json({ success: true })
      log.info(`Successfully deleted access point ${point.uuid}`)

      // Send audit event
      sendAuditEvent(EventSender.EVENT_TYPE_DELETE, point)
    })
    .catch(err => {
      if (err.status) { res.status(err.status) }
      else { res.status(500) }
      log.error(`Error deleting access point ${req.params.uuid}: ${err.message}`)
      res.json({ success: false, message: err.message })
    })
})

module.exports = router
