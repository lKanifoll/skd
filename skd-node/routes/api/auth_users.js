const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const validator = require('validator')
const AuthUserModel = require(path.join(__dirname, '../../nosql/auth-user'))
const ApiUtil = require(path.join(__dirname, './api-util'))

function authValidator(req, res, next) {
  const log = intel.getLogger('REST.API.AUTH_USERS')
  if (!req.body.password) {
    log.error(`Error creating/updating authorization user ${req.body.login}: User password was not specified`)
    res.status(400).json({ success: false, message: 'Password is required to create new authorization user' })
    return
  }

  if (!validator.isAlphanumeric(req.body.login) || req.body.login === 'admin') {
    const message = 'Login should only contain latin characters and numbers and can\'t be "admin"'
    log.error(`Error adding auth user ${req.body.login}: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  if (parseInt(req.body.exp) > 1000000000) {
    const message = 'Session lifetime must be shortened'
    log.error(`Error adding auth user ${req.body.login}: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }
  req.body.user = req.body.user.toLowerCase()

  next()
}

function checkId(req, res, next) {
  const log = intel.getLogger('REST.API.AUTH_USERS.PUT')

  if (req.params.id !== req.body.login) {
    const message = `Login path (${req.params.login}) and body (${req.body.login}) params mismatch!`
    log.error(`Error updating user: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  if (parseInt(req.body.exp) > 1000000000) {
    const message = 'Session lifetime must be shortened'
    log.error(`Error adding auth user ${req.body.login}: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  req.body.user = req.body.user.toLowerCase()

  next()
}

router.get('/', ApiUtil.defaultModelsGet(AuthUserModel))
router.get('/:id', ApiUtil.defaultModelGet(AuthUserModel))
router.post('/', authValidator, ApiUtil.defaultModelPost(AuthUserModel))
router.put('/:id', checkId, ApiUtil.defaultModelPut(AuthUserModel))
router.delete('/:id', ApiUtil.defaultModelDelete(AuthUserModel))

module.exports = router
