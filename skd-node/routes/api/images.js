const router = require('express').Router()
const validator = require('validator')
const intel = require('intel')
const ImageModel = require('../../nosql/image')
const StaffModel = require('../../nosql/staff')
const EventSender = require('../../util/event-sender')

const sendAuditEvent = (employee, user) => {
  EventSender.sendEvent({
    reason: EventSender.EVENT_TYPE_MODIFY_DATA,
    object_type: StaffModel.TYPE,
    object_id: employee.uuid,
    object_name: employee.full_name,
    author_id: user.login,

    object_uuid: employee.uuid,
    author_role: user.role,
    author_login: user.login,
    author_name: user.author_full_name,
    author_link: user.author_link,
    author_image: user.author_image
  })
}

/**
 * Get existing image
 */
router.get('/:uuid', (req, res) => {
  const log = intel.getLogger('REST.API.IMAGES.GET')

  if (!validator.isUUID(req.params.uuid)) {
    const message = `${req.params.uuid} is not a valid UUID`
    log.error(`Error getting image: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  log.verbose(`Getting image ${req.params.uuid}`)

  ImageModel.findById(req.params.uuid)
    .then(image => {
      log.debug(`Found image ${req.params.uuid}`)
      res.status(200).json(image.json())
    })
    .catch(err => {
      err.status = err.status || 500
      err.status === 404 ?
        log.warn(`Image ${req.params.uuid} does not exist`) :
        log.error(`Error getting image ${req.params.uuid}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

/**
 * Add new image
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.IMAGES.POST')

  if (!validator.isUUID(req.body.uuid)) {
    const message = `${req.body.uuid} is not a valid UUID`
    log.error(`Error posting new image: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  log.debug(`Posting new image ${req.body.uuid} of size ${req.body.image_data.length}`)

  const image = new ImageModel(req.body)
  image.create()
    .then(() => {
      // Generate audit event
      // eslint-disable-next-line promise/no-nesting
      StaffModel.findById(req.body.uuid)
        .then(employee => sendAuditEvent(employee, req.user))
        .catch(err => log.error(`Error getting image owner to send audit event: ${err.message}`))

      log.info(`Successfully added new image ${req.body.uuid} of size ${req.body.image_data.length}`)
      res.status(201).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error posting new image ${req.body.uuid}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

/**
 * Update image
 */
router.put('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.IMAGES.PUT.${req.params.uuid}`)

  if (!validator.isUUID(req.params.uuid)) {
    const message = `${req.params.uuid} is not a valid UUID`
    log.error(`Error posting new image: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  log.debug(`Updating image ${req.params.uuid} by new data of size ${req.body.image_data.length}`)
  ImageModel.updateData(req.params.uuid, req.body.image_data)
    .then(modified => {
      if (modified) {
        // Generate audit event
        // eslint-disable-next-line promise/no-nesting
        StaffModel.findById(req.params.uuid)
          .then(employee => sendAuditEvent(employee, req.user))
          .catch(err => log.error(`Error getting image owner to send audit event: ${err.message}`))
      }

      log.info(`Successfully updated image ${req.params.uuid}`)
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error updating image ${req.params.uuid}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

/**
 * Delete image by UUID
 */
router.delete('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.IMAGES.DELETE.${req.params.uuid}`)

  if (!validator.isUUID(req.params.uuid)) {
    const message = `${req.params.uuid} is not a valid UUID`
    log.error(`Error deleting image: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  log.debug(`Deleting image ${req.params.uuid}`)

  ImageModel.deleteById(req.params.uuid)
    .then(() => {
      // Generate audit event
      // eslint-disable-next-line promise/no-nesting
      StaffModel.findById(req.params.uuid)
        .then(employee => { if (employee) { sendAuditEvent(employee, req.user) } })
        .catch(err => log.error(`Error getting image owner to send audit event: ${err.message}`))

      log.info(`Successfully deleted image ${req.params.uuid}`)
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error deleting image ${req.params.uuid}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

module.exports = router
