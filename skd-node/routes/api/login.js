const router = require('express').Router()
const intel = require('intel')
const jwt = require('jsonwebtoken')
const path = require('path')
const { DateTime } = require('luxon')
const AuthUserModel = require(path.join(__dirname, '../../nosql/auth-user'))
// const Notifier = require(path.join(__dirname, '../../util/notifier'))

const log = intel.getLogger('REST.API.LOGIN')

/**
 * Login and get auth token
 */
router.post('/', (req, res) => {
  log.info(`Logging in as ${req.body.login}`)

  AuthUserModel.findAndAuth(req.body.login, req.body.password)
    .then(user => {
      if (user) {
        const token = jwt.sign({ login: user.login, role: user.role, exp: DateTime.utc().plus({ hours: 10 }).toSeconds() }, 'chaosphere')
        res.status(200).json({ user: user.json(), token })
        // Notifier.notify(Notifier.INFO, `Пользователь ${user.login} (привилегии: ${user.role}) получил токен доступа`)
      } else {
        // Notifier.notify(Notifier.ALERT, `Пользователю ${req.body.login} отказано в доступе`)
        res.status(401).json({ success: false, message: 'Unauthorized' })
      }
    })
    .catch(err => {
      err.status = err.status || 500
      // Notifier.notify(Notifier.ALERT, `Пользователю ${req.body.login} отказано в доступе`)
      log.error(`Error getting authorization user ${req.body.login} from db: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

module.exports = router
