const router = require('express').Router()
const intel = require('intel')
const jwt = require('jsonwebtoken')
const path = require('path')
const { DateTime } = require('luxon')
const configurator = require(path.join(__dirname, '../../util/configurator'))
const Notifier = require(path.join(__dirname, '../../util/notifier'))
const CertBuilder = require(path.join(__dirname, '../../util/cert-builder'))

const log = intel.getLogger('REST.API.EXTEND_SESSION')

router.post('/', (req, res) => {
  log.info(`Extending session for user: ${req.user.login}`)

  if (configurator.is_basic_licence)  { return res.status(401).json({ success: false, message: 'Unauthorized' }) }

  const token = jwt.sign({ login: req.user.login, role: req.user.role, exp: DateTime.utc().plus({ minutes: req.user.exp }).toSeconds() }, CertBuilder.secret)
  Notifier.notify(Notifier.INFO, `Пользователю ${req.user.login} (привилегии: ${req.user.role}) продлён токен доступа`)
  res.status(200).json({ user: req.user, token })
})

module.exports = router
