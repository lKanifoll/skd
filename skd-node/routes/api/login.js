const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const passport = require('passport')
const jwt = require('jsonwebtoken')
const AuthUserModel = require(path.join(__dirname, '../../nosql/auth-user'))

const log = intel.getLogger('REST.API.LOGIN')

router.post('/', (req, res) => {
  log.info(`Logging in as ${req.body.login}`)

  passport.authenticate('local', { session: false }, (err, user) => {
    if (err) {
      log.error(`Error logging in as ${req.body.login}: ${err}`)
      res.json(500).json({ success: false, message: err })
      return
    }

    if (user) {
      const token = jwt.sing(user, 'chaosphere')
      res.status(200).json({ user, token })
    } else {
      res.status(401).json({ success: false, message: 'Unauthorized' })
    }
  })
})

module.exports = router
