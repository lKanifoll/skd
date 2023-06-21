const router = require('express').Router()
const intel = require('intel')
const RequestError = require('../../util/request-error')
const ApiUtil = require('./api-util')
const EventSender = require('../../util/event-sender')

function sendAuditEvent(reason, object, author) {
  EventSender.sendEvent({
    reason: reason,
    object_type: object.type,
    object_id: object.id,
    object_name: object.name,
    author_id: author.login,

    object_uuid: object.id,
    author_role: author.role,
    author_login: author.login,
    author_name: author.author_full_name,
    author_link: author.author_link,
    author_image: author.author_image
  })
}

// Model in req.Model field.
router.get('/', ApiUtil.defaultModelsGet())
router.get('/:id', ApiUtil.defaultModelGet())

/**
 * Create new
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.STAFF_PROPERTIES.POST')
  const Model = req.Model

  if (Model.isDefault(req.body)) {
    const message = 'One or few of supplied properties already exist'
    log.error(`Error adding new staff properties: ${message}`)
    res.status(409).json({ success: false, message: message })
    return
  }

  for (const prop of req.body) {
    if (prop.type === 'directory_entry' && !prop.value_directory) {
      const message = `"value_directory" property is not set for "${prop.name}"`
      log.error(`Error adding new staff properties: ${message}`)
      res.status(400).json({ success: false, message: message })
      return
    }
  }

  log.debug(`Adding new staff properties: ${JSON.stringify(req.body)}`)
  Model.createProperties(req.body)
    .then(() => {
      process.emit('StaffPropsChanged')
      res.status(201).json({ success: true, message: `Successfully created ${req.body.length} new staff properties` })
      req.body.forEach(data => {
        const model = new model(data)
        sendAuditEvent(EventSender.EVENT_TYPE_CREATE, { type: model.TYPE, id: model.name, name: model[Model.AUDIT_NAME_PROP] }, req.user)
      })
    })
    .catch(err => {
      const status = err.status || 500
      log.error(`Error adding new staff properties: ${err.message}`)
      res.status(status).json({ success: false, message: err.message })
    })
})

/**
 * Update staff property data
 */
router.put('/:name', (req, res) => {
  const log = intel.getLogger(`REST.API.STAFF_PROPERTIES.PUT`)
  const Model = req.Model

  // Check if default parameter name not changed
  if (Model.isDefault([{ name: req.params.name }])) {
    if (req.params.name !== req.body.name) {
      const message = `Default property "${req.params.name}" name can't be changed!`
      log.error(`Error updating staff property "${req.params.name}": ${message}`)
      res.status(400).json({ success: false, message: message })
      return
    }
  }

  const model = new Model(req.body)
  Model.findById(req.params.name)
    .then(prop => {
      if (prop) {
        log.info(`Updating staff property "${req.params.name}" with ${JSON.stringify(req.body)}`)
        return prop.update(req.body)
      } else {
        throw new RequestError(404, `Staff property "${req.params.name}" does not exist`)
      }
    })
    .then(() => {
      log.info(`Successfully update staff property "${req.params.name}"`)
      process.emit('StaffPropsChanged')
      res.status(200).json({ success: true, message: 'OK' })
      sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, { type: Model.TYPE, id: model.name, name: model[Model.AUDIT_NAME_PROP] }, req.user)
    })
    .catch(err => {
      const status = err.status || 500
      log.error(`Error updating staff property "${req.params.name}": ${err.message}`)
      res.status(status).json({ success: false, message: err.message })
    })
})

/**
 * Delete property by name
 */
router.delete('/:name', (req, res) => {
  const log = intel.getLogger(`REST.API.STAFF_PROPERTIES.DELETE.${req.params.name}`)

  const Model = req.Model
  if (Model.isDefault([{ name: req.params.name }])) {
    const message = `"${req.params.name}" property is default and therefore can't be deleted!`
    log.error(`Error deleting property: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  log.debug(`Deleting staff property "${req.params.name}"`)

  const model = new Model(req.params)
  Model.findById(req.params.name)
    .then(prop => {
      if (prop) {
        return prop.delete()
      } else {
        throw new RequestError(404, `Staff property "${req.params.name}" does not exist`)
      }
    })
    .then(() => {
      log.info(`Staff property "${req.params.name}" successfully deleted`)
      process.emit('StaffPropsChanged')
      res.status(200).json({ success: true, message: 'OK' })
      sendAuditEvent(EventSender.EVENT_TYPE_DELETE, { type: Model.TYPE, id: model.name, name: model[Model.AUDIT_NAME_PROP] }, req.user)
    })
    .catch(err => {
      const status = err.status || 500
      log.error(`Error deleting staff property "${req.params.name}: ${err.message}"`)
      res.status(status).json({ success: false, message: err.message })
    })
})

module.exports = router
