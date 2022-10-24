const router = require('express').Router()
const intel = require('intel')
const validator = require('validator')
const UserNotificationModel = require('../../nosql/user-notification')
const RequestError = require('../../util/request-error')
const EventSender = require('../../util/event-sender')

const sendAuditEvent = (reason, notification, user) => {
  const name = `Оповещение о переходе в состояние "${notification.state_description}"`
  EventSender.sendEvent({
    reason: reason,
    object_type: UserNotificationModel.TYPE,
    object_id: notification.uuid,
    object_name: name,
    author_id: user.login,

    object_uuid: notification.uuid,
    author_role: user.role,
    author_login: user.login,
    author_name: user.author_full_name,
    author_link: user.author_link,
    author_image: user.author_image
  })
}

/**
 * Get all user defined notifications
 */
router.get('/', (_req, res) => {
  const log = intel.getLogger('REST.API.USER_NOTIFICATIONS.GET')

  UserNotificationModel.readAll()
    .then(models => {
      res.status(200).json(models.map(model => model.json()))
    })
    .catch(err => {
      log.error(`Error reading user notifications: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Get user defined notification by UUID
 */
router.get('/:uuid', (req, res) => {
  const log = intel.getLogger('REST.API.USER_NOTIFICATIONS.GET.' + req.params.uuid)

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    const message = `Invalid UUID: ${req.params.uuid}`
    res.status(400).json({ success: false, message })
    log.error(message)
    return
  }

  UserNotificationModel.findById(uuid)
    .then(notification => {
      if (!notification) { throw new RequestError(404, `User defined notification ${req.params.uuid} does not exist`) }
      res.status(200).json(notification.json())
    })
    .catch(err => {
      log.error(`Error getting user notification ${req.params.uuid}: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Add new user defined notification
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.USER_NOTIFICATIONS.POST')

  const uuid = req.body.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    log.error(`Error creating new user defined notification: ${req.body.uuid} is not a valid UUID`)
    res.status(400).json({ success: false, message: `${req.body.uuid} is not a valid UUID` })
    return
  }

  const notification = new UserNotificationModel(req.body)
  notification.create()
    .then(() => {
      sendAuditEvent(EventSender.EVENT_TYPE_CREATE, notification, req.user)
      res.status(201).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      log.error(`Error creating new user defined notification: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Update user defined notification data
 */
router.put('/:uuid', (req, res) => {
  const log = intel.getLogger('REST.API.USER_NOTIFICATION.PUT.' + req.params.uuid)

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    log.error(`Error updating user defined notification: ${req.params.uuid} is not a valid UUID`)
    res.status(400).json({ success: false, message: `${req.params.uuid} is not a valid UUID` })
    return
  }

  let notification = undefined
  UserNotificationModel.findById(uuid)
    .then(found => {
      notification = found
      if (notification) {
        return notification.update(req.body)
      }

      throw new RequestError(404, `User defined notification ${req.params.uuid} does not exist`)
    })
    .then(() => {
      sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, notification, req.user)
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      log.error(`Error updating user defined notification ${req.params.uuid}: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Delete user defined notification by UUID
 */
router.delete('/:uuid', (req, res) => {
  const log = intel.getLogger('REST.API.USER_NOTIFICATION.DELETE.' + req.params.uuid)

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    log.error(`Error updating user defined notification: ${req.params.uuid} is not a valid UUID`)
    res.status(400).json({ success: false, message: `${req.params.uuid} is not a valid UUID` })
    return
  }

  let notification = undefined
  UserNotificationModel.findById(uuid)
    .then(found => {
      notification = found
      if (!notification) { throw new RequestError(404, `User defined notification ${req.params.uuid} does not exist`) }
      return notification.delete()
    })
    .then(() => {
      sendAuditEvent(EventSender.EVENT_TYPE_DELETE, notification, req.user)
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      log.error(`Error deletin user defined notification ${req.params.uuid}: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

module.exports = router
