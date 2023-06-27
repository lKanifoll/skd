const router = require('express').Router()
const intel = require('intel')
const validator = require('validator')
const uuidGen = require('uuid')
const RequestError = require('../../util/request-error')
const EventSender = require('../../util/event-sender')

const mqtt = require('mqtt')
const config = require('config')
const client = mqtt.connect(config.mqtt_server)
const eventsTopic = '/' + config.serial + '/events/user-events'

const sendAuditEvent = (reason, uuid, message, user, type) => {
  EventSender.sendEvent({
    reason: reason,
    object_type: type,
    object_id: uuid,
    object_name: message,
    author_id: user.login,

    object_uuid: uuid,
    author_role: user.role,
    author_login: user.login,
    author_name: user.author_full_name,
    author_link: user.author_link,
    author_image: user.author_image
  })
}

/**
 * Add new user defined event
 */
router.post('/', (req, res) => {
  const model = req.UserEventModel
  const log = intel.getLogger(`REST.API.${model.TYPE.toUpperCase()}.POST`)

  if(req.body.timestamp === undefined){
    req.body.timestamp = Date.now()
  }

  if(req.body.uuid === undefined){
    req.body.uuid = uuidGen.v1()
  } else {
    const uuid = req.body.uuid.toLowerCase()
    if (!validator.isUUID(uuid)) {
      log.error(`Error creating new user defined event: ${req.body.uuid} is not a valid UUID`)
      res.status(400).json({ success: false, message: `${req.body.uuid} is not a valid UUID` })
      return
    }
  }

  req.body.user_defined = 'true'

  model.create(req.body)
    .then(() => {
      sendAuditEvent(
        EventSender.EVENT_TYPE_CREATE,
        req.body.uuid,
        `Добавление ${model.TYPE} ${req.body.uuid} события`,
        req.user,
        model.TYPE
      )
      req.body.eventType = model.TYPE
      const message = JSON.stringify(req.body)
      client.publish(eventsTopic, message, { qos: 2 }, err => {
        if (err) {
          log.error(`Error sending event "${message}" to MQTT server: ${err}`)
        }
      })
      res.status(201).json({ success: true, message: 'OK', uuid: req.body.uuid })
    })
    .catch(err => {
      log.error(`Error creating new user defined event: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Update user defined event data
 */
router.put('/:uuid', (req, res) => {
  const model = req.UserEventModel
  const log = intel.getLogger(`REST.API.${model.TYPE.toUpperCase()}.PUT.` + req.params.uuid)

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    log.error(`Error updating user defined event:: ${req.body.uuid} is not a valid UUID`)
    res.status(400).json({ success: false, message: `${req.body.uuid} is not a valid UUID` })
    return
  }

  req.body.uuid = req.body.uuid || uuid
  req.body.user_defined = 'true'

  model.findById(uuid)
    .then(found => {
      if (!found) {
        throw new RequestError(404, `User defined event ${req.params.uuid} does not exist`)
      }

      if(!found.data_.user_defined){
        throw new RequestError(403, 'Can`t edit system event')
      }

      model.deleteById(uuid)
    })
    .then(() => {
      model.create(req.body)
    })
    .then(() => {
      sendAuditEvent(
        EventSender.EVENT_TYPE_MODIFY_DATA,
        req.body.uuid,
        `Изменение ${model.TYPE} ${uuid} события`,
        req.user,
        model.TYPE
      )

      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      log.error(`Error updating user defined event ${req.params.uuid}: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Delete user defined event by UUID
 */
router.delete('/:uuid', (req, res) => {
  const model = req.UserEventModel
  const log = intel.getLogger(`REST.API.${model.TYPE.toUpperCase()}.DELETE.` + req.params.uuid)

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    log.error(`Error updating user defined event: ${req.params.uuid} is not a valid UUID`)
    res.status(400).json({ success: false, message: `${req.params.uuid} is not a valid UUID` })
    return
  }

  model.findById(uuid)
    .then(found => {
      if (!found) {
        throw new RequestError(404, `User defined event ${req.params.uuid} does not exist`)
       }

      if(!found.data_.user_defined){
        throw new RequestError(403, 'Can`t edit system event')
      }

      return model.deleteById(uuid)
    })
    .then(() => {
      sendAuditEvent(
        EventSender.EVENT_TYPE_DELETE,
        uuid,
        `Удаление ${model.TYPE} ${uuid} события`,
        req.user,
        model.TYPE
      )

      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      log.error(`Error deleting user defined event ${req.params.uuid}: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

module.exports = router
