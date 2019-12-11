const router = require('express').Router()
const path = require('path')
const NotificationEventModel = require(path.join(__dirname, '../../nosql/notification-event'))

router.get('/', (_req, res) => {
  res.status(200).json(NotificationEventModel.ERROR_CODES)
})

module.exports = router
