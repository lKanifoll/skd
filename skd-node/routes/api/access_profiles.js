const router = require('express').Router()
const path = require('path')
const intel = require('intel')
const validator = require('validator')
const AccessProfileModel = require(path.join(__dirname, '../../nosql/access-profile'))
const RequestError = require(path.join(__dirname, '../../util/request-error'))
const EventSender = require(path.join(__dirname, '../../util/event-sender'))

// Send audit event
const sendAuditEvent = (reason, profile, user) => {
  EventSender.sendEvent({
    reason: reason,
    object_type: AccessProfileModel.TYPE,
    object_id: profile.uuid,
    object_name: `профиль доступа "${profile.name}"`,
    author_id: user.login,
    author_name: user.login
  })
}

/**
 * Get all existing access profiles
 */
router.get('/', (_req, res) => {
  const log = intel.getLogger('REST.API.ACCESS_PROFILES.GET')

  AccessProfileModel.readAll()
    .then(profiles => {
      log.debug(`Sending ${profiles.length} access profiles`)
      res.status(200).json(profiles.map(profile => { return profile.json() }))
    })
    .catch(err => {
      log.error(`Error getting access profiles: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Get access profile by UUID
 */
router.get('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.ACCESS_PROFILES.GET.${req.params.uuid}`)

  if (!validator.isUUID(req.params.uuid)) {
    const message = `Invalid request UUID: ${req.params.uuid}`
    log.error(message)
    res.status(400).json({ success: false, message: `Invalid request UUID: ${req.params.uuid}` })
    return
  }

  log.debug(`Searching for access profile ${req.params.uuid}`)

  AccessProfileModel.findById(req.params.uuid)
    .then(profile => {
      if (profile) {
        res.status(200).json(profile.json())
      } else {
        const message = `Access profile with UUID ${req.params.uuid} does not exsist`
        log.warn(message)
        res.status(404).json({ success: false, message: message })
      }
    })
    .catch(err => {
      log.error(`Error getting access profile ${req.params.uuid}: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Add new access profile
 * @see swagger/definitions/access-profile.yaml
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.ACCESS_PROFILES.POST')

  log.debug(`Adding new access profile: ${JSON.stringify(req.body)}`)

  const profile = new AccessProfileModel(req.body)
  profile.create()
    .then(() => {
      res.status(201).json({ success: true })
      sendAuditEvent(EventSender.EVENT_TYPE_CREATE, profile, req.user)
    })
    .catch(err => {
      err.status ? res.status(err.status) : res.status(500)
      log.error(`Error adding new access profile: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Modify access profile
 */
router.put('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.ACCESS_PROFILES.PUT`)

  if (!validator.isUUID(req.params.uuid)) {
    const message = `Invalid request UUID: ${req.params.uuid}`
    log.error(message)
    res.status(400).json({ success: false, message: `Invalid request UUID: ${req.params.uuid}` })
    return
  }

  if (req.params.uuid !== req.body.uuid) {
    const message = `Request (${req.params.uuid}) and body (${req.body.uuid}) UUIDs mismatch!`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }

  log.debug(`Modifying access profile ${req.params.uuid} with data: ${JSON.stringify(req.body)}`)

  AccessProfileModel.findById(req.body.uuid)
    .then(profile => {
      if (profile) {
        return profile.update(req.body).then(() => profile)
      } else {
        return Promise.reject(new RequestError(404, `Access profile ${req.params.uuid} does not exist`))
      }
    })
    .then(profile => {
      log.info(`Successfully updated access profile ${req.params.uuid}`)
      sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, profile, req.user)
      res.status(200).json({ success: true })
    })
    .catch(err => {
      err.status ? res.status(err.status) : res.status(500)
      log.error(`Error updating access profile ${req.params.uuid}: ${err.message}`)
      res.json({ success: false, message: err.message })
    })
})

/**
 * Delete access profile
 */
router.delete('/:uuid', (req, res) => {
  const log = intel.getLogger('REST.API.ACCESS_PROFILES.DELETE')

  if (!validator.isUUID(req.params.uuid)) {
    const message = `Invalid request UUID: ${req.params.uuid}`
    log.error(message)
    res.status(400).json({ success: false, message: `Invalid request UUID: ${req.params.uuid}` })
    return
  }

  log.debug(`Deleting access profile ${req.params.uuid}`)

  AccessProfileModel.findById(req.params.uuid)
    .then(profile => {
      if (profile) {
        return profile.delete().then(() => profile)
      } else {
        return Promise.reject(new RequestError(404, `Access profile ${req.params.uuid} does not exist`))
      }
    })
    .then(profile => {
      log.info(`Successfully deleted access profile ${req.params.uuid}`)
      res.status(200).json({ success: true })
      sendAuditEvent(EventSender.EVENT_TYPE_DELETE, profile, req.user)
    })
    .catch(err => {
      err.status ? res.status(err.status) : res.status(500)
      log.error(`Error deleting access profile ${req.params.uuid}: ${err}`)
      res.json({ success: false, message: err.message })
    })
})

module.exports = router
