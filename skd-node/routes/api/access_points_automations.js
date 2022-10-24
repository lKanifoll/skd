const router = require('express').Router()
const intel = require('intel')
const validator = require('validator')
const AccessPointsAutomationModel = require('../../nosql/access-points-automation')
const RequestError = require('../../util/request-error')
const EventSender = require('../../util/event-sender')

const sendAuditEvent = (reason, auto, user) => {
  // Send audit event
  EventSender.sendEvent({
    reason: reason,
    object_type: AccessPointsAutomationModel.TYPE,
    object_id: auto.uuid,
    object_name: `Автоматизация "${auto.name}"`,
    author_id: user.login,

    object_uuid: auto.uuid,
    author_role: user.role,
    author_login: user.login,
    author_name: user.author_full_name,
    author_link: user.author_link,
    author_image: user.author_image
  })
}

/**
 * Get all access points automations
 */
router.get('/', (_req, res) => {
  const log = intel.getLogger('REST.API.ACCESS_POINTS_AUTOMATION.GET')

  AccessPointsAutomationModel.readAll()
    .then(autos => {
      res.status(200).json(autos.map(auto => auto.json()))
    })
    .catch(err => {
      log.error(`Error getting access points automation: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Get access points automation by UUID
 */
router.get('/:uuid', (req, res) => {
  const log = intel.getLogger('REST.API.ACCESS_POINTS_AUTOMATION.GET')

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    log.error(`Error getting access point automation: ${req.params.uuid} is not a valid UUID`)
    res.status(400).json({ success: false, message: `${req.params.uuid} is not a valid UUID` })
    return
  }

  AccessPointsAutomationModel.findById(uuid)
    .then(auto => {
      if (!auto) {
        log.warn(`Error getting automation: ${req.params.uud} does not exist`)
        res.status(404).json({ success: false, message: `Automation ${req.params.uuid} does not exist` })
        return
      }

      res.status(200).json(auto.json())
    })
    .catch(err => {
      log.error(`Error getting access points automation ${req.params.uuid}: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Create new access points automation
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.ACCESS_POINTS_AUTOMATION.POST')

  const uuid = req.body.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    log.error(`Error creating new automation (${req.body}): ${req.body.uuid} is not a valid uuid`)
    res.status(400).json({ success: false, message: `${req.body.uuid} is not a valid uuid` })
    return
  }

  req.body.uuid = uuid
  req.body.access_points = req.body.access_points.map(point => point.toLowerCase())
  const auto = new AccessPointsAutomationModel(req.body)
  auto.create()
    .then(() => {
      sendAuditEvent(EventSender.EVENT_TYPE_CREATE, auto, req.user)
      res.status(201).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      res.status(err.status || 500).json({ success: false, message: err.message })
      log.error(`Error creating new automation: ${err.message}`)
    })
})

/**
 * Udate access points automation
 */
router.put('/:uuid', (req, res) => {
  const log = intel.getLogger('REST.API.ACCESS_POINTS_AUTOMATION.PUT')

  const uuid = req.params.uuid
  if (!validator.isUUID(uuid)) {
    log.error(`Error updating automation: ${req.params.uuid} is not a valid uuid`)
    res.status(400).json({ success: false, message: `${req.params.uuid} is not a valid uuid` })
    return
  }

  if (req.params.uuid !== req.body.uuid) {
    log.error(`Error updating automation ${req.params.uuid}: Body and path UUID mismatch`)
    res.status(400).json({ success: false, message: 'Body and path UUID mismatch' })
    return
  }

  req.body.access_points = req.body.access_points.map(point => point.toLowerCase())
  let auto = undefined
  AccessPointsAutomationModel.findById(uuid)
    .then(found => {
      auto = found
      if (!auto) { throw new RequestError(404, `Automation ${req.params.uuid} does not exist`) }
      return auto.update(req.body)
    })
    .then(() => {
      sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, auto, req.user)
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      log.error(`Error updating automation ${req.params.uuid}: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Delete access points automation by UUID
 */
router.delete('/:uuid', (req, res) => {
  const log = intel.getLogger('REST.API.ACCESS_POINTS_AUTOMATION.DELETE')

  const uuid = req.params.uuid
  if (!validator.isUUID(uuid)) {
    log.error(`Error deleting automation: ${req.params.uuid} is not a valid uuid`)
    res.status(400).json({ success: false, message: `${req.params.uuid} is not a valid uuid` })
    return
  }

  let auto = undefined
  AccessPointsAutomationModel.findById(uuid)
    .then(found => {
      auto = found
      return AccessPointsAutomationModel.deleteById(uuid)
    })
    .then(() => {
      sendAuditEvent(EventSender.EVENT_TYPE_DELETE, auto, req.user)
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      log.error(`Error deleting automation ${req.params.uuid}: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

module.exports = router
