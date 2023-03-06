const router = require('express').Router()
const intel = require('intel')
const jwt = require('jsonwebtoken')
const path = require('path')
const { DateTime } = require('luxon')
const configurator = require(path.join(__dirname, '../../util/configurator'))
const EventSender = require(path.join(__dirname, '../../util/event-sender'))
const CertBuilder = require(path.join(__dirname, '../../util/cert-builder'))
const config = require('config')

const log = intel.getLogger('REST.API.EXTEND_SESSION')

router.post('/', (req, res) => {
  log.info(`Extending session for user: ${req.user.login}`)

  if (configurator.is_basic_licence)  { return res.status(401).json({ success: false, message: 'Unauthorized' }) }

  const token = jwt.sign({ login: req.user.login, role: req.user.role, exp: DateTime.utc().plus({ minutes: req.user.exp }).toSeconds() }, CertBuilder.secret)
  EventSender.sendEvent({
    reason: `Пользователю ${req.user.login} (привилегии: ${req.user.role}) продлён токен доступа`,
    object_name: `Контроллер ${config.serial} `,
    author_id: req.user.login,

    author_role: req.user.role,
    author_login: req.user.login,
    author_name: req.user.author_full_name,
    author_link: req.user.author_link,
    author_image: req.user.author_image
  })
  res.status(200).json({ user: req.user, token })
})

module.exports = router
