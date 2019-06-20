const router = require('express').Router()
const intel = require('intel')
const jwt = require('jsonwebtoken')

const log = intel.getLogger('REST.API.EXTEND_SESSION')

router.post('/', (req, res) => {
  log.info(`Extending session for user: ${req.user.login}`)

  const token = jwt.sign({ login: req.user.login, role: req.user.role }, 'chaosphere', { expiresIn: '10h' })
  res.status(200).json({ user: req.user, token })
})

module.exports = router
