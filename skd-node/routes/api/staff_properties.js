const router = require('express').Router()
const intel = require('intel')
const StaffPropertyModel = require('../../nosql/staff-property')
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

router.get('/', ApiUtil.defaultModelsGet(StaffPropertyModel))
router.get('/:id', ApiUtil.defaultModelGet(StaffPropertyModel))

/**
 * Create new
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.STAFF_PROPERTIES.POST')

  if (StaffPropertyModel.isDefault(req.body)) {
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
  StaffPropertyModel.createProperties(req.body)
    .then(() => {
      process.emit('StaffPropsChanged')
      res.status(201).json({ success: true, message: `Successfully created ${req.body.length} new staff properties` })
      req.body.forEach(data => {
        const model = new StaffPropertyModel(data)
        sendAuditEvent(EventSender.EVENT_TYPE_CREATE, { type: StaffPropertyModel.TYPE, id: model.name, name: model[StaffPropertyModel.AUDIT_NAME_PROP] }, req.user)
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

  // Check if default parameter name not changed
  if (StaffPropertyModel.isDefault([{ name: req.params.name }])) {
    if (req.params.name !== req.body.name) {
      const message = `Default property "${req.params.name}" name can't be changed!`
      log.error(`Error updating staff property "${req.params.name}": ${message}`)
      res.status(400).json({ success: false, message: message })
      return
    }
  }

  const model = new StaffPropertyModel(req.body)
  StaffPropertyModel.findById(req.params.name)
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
      sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, { type: StaffPropertyModel.TYPE, id: model.name, name: model[StaffPropertyModel.AUDIT_NAME_PROP] }, req.user)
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

  if (StaffPropertyModel.isDefault([{ name: req.params.name }])) {
    const message = `"${req.params.name}" property is default and therefore can't be deleted!`
    log.error(`Error deleting property: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  log.debug(`Deleting staff property "${req.params.name}"`)

  const model = new StaffPropertyModel(req.params)
  StaffPropertyModel.findById(req.params.name)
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
      sendAuditEvent(EventSender.EVENT_TYPE_DELETE, { type: StaffPropertyModel.TYPE, id: model.name, name: model[StaffPropertyModel.AUDIT_NAME_PROP] }, req.user)
    })
    .catch(err => {
      const status = err.status || 500
      log.error(`Error deleting staff property "${req.params.name}: ${err.message}"`)
      res.status(status).json({ success: false, message: err.message })
    })
})

module.exports = router
