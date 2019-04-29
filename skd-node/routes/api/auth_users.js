const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const validator = require('validator')
const AuthUserModel = require(path.join(__dirname, '../../nosql/auth-user'))
const EventSender = require(path.join(__dirname, '../../util/event-sender'))

const sendAuditEvent = (reason, user, author) => {
  EventSender.sendEvent({
    reason: reason,
    object_type: AuthUserModel.TYPE,
    object_id: user.login,
    object_name: user.login,
    author_id: author.login || author.user,
    author_name: author.login
  })
}

/**
 * Get all auth users
 */
router.get('/', (_req, res) => {
  const log = intel.getLogger('REST.API.AUTH_USERS.GET')

  AuthUserModel.readAll()
    .then(users => {
      res.status(200).json(users.map(user => user.json()))
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error getting authorization users: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

/**
 * Get auth user by login
 * @type {Boolean}
 */
router.get('/:login', (req, res) => {
  const log = intel.getLogger(`REST.API.AUTH_USERS.GET.${req.params.login}`)

  AuthUserModel.findById(req.params.login)
    .then(model => {
      if (!model) {
        const message = `User ${req.params.login} does not exist`
        log.error(`Error getting authorization user ${req.params.login}: ${message}`)
        res.status(404).json({ success: false, message: message })
        return
      }
      res.status(200).json(model.json())
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error getting authorization user ${req.params.login}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

/**
 * Add new auth user
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.AUTH_USERS.POST')

  if (!req.body.password) {
    log.error(`Error creating new user ${req.body.login} :User password was not specified`)
    res.staus(400).json({ success: false, message: 'Password is required to create new authorization user' })
    return
  }

  if (!validator.isAlphanumeric(req.body.login) || req.body.login === 'admin') {
    const message = 'Login should only contain latin characters and numbers and can\'t be "admin"'
    log.error(`Error adding auth user ${req.body.login}: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  const user = new AuthUserModel(req.body)
  log.debug(`Adding new authorization user ${user.login} as ${user.role}`)

  user.create()
    .then(() => {
      sendAuditEvent(EventSender.EVENT_TYPE_CREATE, user, req.user)
      log.info(`Successfully added new authorization user ${user.login} as ${user.role}`)
      res.status(201).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error adding auth user ${user.login}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

/**
 * Update auth user data
 */
router.put('/:login', (req, res) => {
  const log = intel.getLogger(`REST.API.AUTH_USERS.PUT.${req.params.login}`)

  if (req.params.login !== req.body.login) {
    const message = `Login path (${req.params.login}) and body (${req.body.login}) params mismatch!`
    log.error(`Error updating user: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  if (!validator.isAlphanumeric(req.body.login)) {
    const message = 'Login should only contain latin characters and numbers'
    log.error(`Error adding auth user ${req.body.login}: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  AuthUserModel.updateById(req.body)
    .then(() => {
      sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, req.body, req.user)
      log.info(`Successfully updated authorization user ${req.body.login}`)
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error updating user ${req.params.login}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

/**
 * Delete auth user
 */
router.delete('/:login', (req, res) => {
  const log = intel.getLogger(`REST.API.AUTH_USERS.DELETE.${req.params.login}`)

  log.debug(`Deleting user ${req.params.login}`)
  AuthUserModel.deleteById(req.params.login)
    .then(() => {
      sendAuditEvent(EventSender.EVENT_TYPE_DELETE, { login: req.params.login }, req.user)
      log.info(`Successfully deleted auth user ${req.params.login}`)
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error deleting auth user ${req.params.login}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

module.exports = router
