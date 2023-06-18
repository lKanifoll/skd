const router = require('express').Router()
const intel = require('intel')
const jwt = require('jsonwebtoken')
const path = require('path')
const { DateTime } = require('luxon')
const AuthUserModel = require(path.join(__dirname, '../../nosql/auth-user'))
const Notifier = require(path.join(__dirname, '../../util/notifier'))
const EventSender = require(path.join(__dirname, '../../util/event-sender'))
const CertBuilder = require(path.join(__dirname, '../../util/cert-builder'))

const log = intel.getLogger('REST.API.LOGIN')

/**
 * Login and get auth token
 */
router.post('/', (req, res) => {
  log.info(`Logging in as ${req.body.login} from ${req.ip}`)

  AuthUserModel.findAndAuth(req.body.login, req.body.password)
    .then(async (user) => {
      if (user) {
        await AuthUserModel.writeCurrentUserLogin(user.login)
        const token = jwt.sign({ login: user.login, staff: user.data_.staff, role: user.role, exp: DateTime.utc().plus({ minutes: user.exp }).toSeconds() }, CertBuilder.secret)
        res.status(200).json({ user: user.json(), token })
        EventSender.sendEvent({
          reason: EventSender.EVENT_TYPE_EXECUTE_TOKEN_ACCEPTED,
          object_type: AuthUserModel.TYPE,
          object_id: user.login,
          object_name: user.login,
          author_id: user.login,

          object_uuid: user.login,
          author_role: user.role,
          author_login: user.login,
          author_name: user.author_full_name,
          author_link: user.author_link,
          author_image: user.author_image
        })
      } else {
        res.status(401).json({ success: false, message: 'Unauthorized' })
        Notifier.notify(Notifier.ALERT, `Пользователю ${req.body.login} отказано в доступе`)
        log.warn(`Bad user login with ${req.body.login} from ${req.ip}`)
        EventSender.sendEvent({
          reason: EventSender.EVENT_TYPE_EXECUTE_TOKEN_REJECTED,
          object_type: AuthUserModel.TYPE,
          object_id: req.body.login,
          object_name: req.body.login,
          author_id: req.body.login,

          object_uuid: req.body.login,
        })
      }
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error getting authorization user ${req.body.login} from db: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

module.exports = router
