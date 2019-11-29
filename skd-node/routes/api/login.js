const router = require('express').Router()
const intel = require('intel')
const jwt = require('jsonwebtoken')
const path = require('path')
const { DateTime } = require('luxon')
const AuthUserModel = require(path.join(__dirname, '../../nosql/auth-user'))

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
      } else {
        res.status(401).json({ success: false, message: 'Unauthorized' })
      }
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error getting authorization user ${req.body.login} from db: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

module.exports = router
