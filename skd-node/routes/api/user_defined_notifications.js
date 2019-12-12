const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const validator = require('validator')
const UserNotificationModel = require(path.join(__dirname, '../../nosql/user-notification'))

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
    .then(() => res.status(201).json({ success: true, message: 'OK' }))
    .catch(err => {
      log.error(`Error creating new user defined notification: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

module.exports = router
