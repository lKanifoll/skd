const router = require('express').Router()
const intel = require('intel')
const validator = require('validator')
const ScheduleModel = require('../../nosql/schedule')
const EventSender = require('../../util/event-sender')
const RequestError = require('../../util/request-error')
const ApiUtils = require('./api-util')

const sendAuditEvent = (reason, schedule, user) => {
  EventSender.sendEvent({
    reason: reason,
    object_type: ScheduleModel.TYPE,
    object_id: schedule.uuid,
    object_name: `расписание "${schedule.name}"`,
    author_id: user.login,

    object_uuid: schedule.uuid,
    author_role: user.role,
    author_login: user.login,
    author_name: user.author_full_name,
    author_link: user.author_link,
    author_image: user.author_image
  })
}

function validateIntervals(req, res, next) {
  if (Object.keys(req.body.access_intervals).sort((a, b) => Number.parseInt(a) - Number.parseInt(b)).every((id, idx) => id == idx)) {
    next()
  } else {
    res.status(400).json({ success: false, message: '"access_intervals" day types must be consecutive numbers' })
  }
}

/**
 * Get all existing schedules
 */
router.get('/', (_req, res) => {
  const log = intel.getLogger('REST.API.SCHEDULES.GET')

  ScheduleModel.readAll()
    .then(schedules => {
      log.debug(`Sending ${schedules.length} schedules`)
      res.status(200).json(schedules.map(schedule => schedule.json()))
    })
    .catch(err => {
      log.error(`Error reading schedules: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Get schedule by id
 */
router.get('/:id', ApiUtils.uuidValidator(ScheduleModel), (req, res) => {
  const log = intel.getLogger(`REST.API.SCHEDULES.GET.${req.params.id}`)

  log.debug(`Searching for schedule ${req.params.id}`)
  if (!validator.isUUID(req.params.id)) {
    const message = `${req.params.id} is not a valid UUID`
    log.error(`Error getting schedule: ${message}`)
    res.status(400).json({ success: false, message: message})
    return
  }

  ScheduleModel.findById(req.params.id)
    .then(schedule => {
      if (schedule) {
        res.status(200).json(schedule.json())
      } else {
        res.status(404).json({ success: false, message: `Schedule with UUID ${req.params.id} does not exist` })
      }
    })
    .catch(err => {
      log.error(`Error reading schedule ${req.params.id}: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Create new schedule
 */
router.post('/', validateIntervals, (req, res) => {
  const log = intel.getLogger('REST.API.SCHEDULES.POST')

  log.info(`Creating new schedule`)
  req.body.uuid = req.body.uuid.toLowerCase()
  const schedule = new ScheduleModel(req.body)

  schedule.create()
    .then(() => {
      log.info(`Successfully created new schedule: ${schedule.name}`)
      sendAuditEvent(EventSender.EVENT_TYPE_CREATE, schedule, req.user)
      res.status(201).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      if (!err.status) { err.status = 500 }
      log.error(`Error creating new schedule: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

/**
 * Update existing schedule
 */
router.put('/:id', ApiUtils.uuidValidator(ScheduleModel, true), validateIntervals, (req, res) => {
  const log = intel.getLogger(`REST.API.SCHEDULES.PUT.${req.params.id}`)

  log.info(`Updating schedule ${req.params.id}`)
  if (!validator.isUUID(req.params.id)) {
    const message = `${req.params.id} is not a valid UUID!`
    log.error(message)
    res.status(400).json({ success: true, message: message })
    return
  }

  if (req.body.uuid !== req.params.id) {
    const message = `Request (${req.params.id}) and body (${req.body.uuid}) UUID mismatch!`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }

  let schedule = undefined
  ScheduleModel.findById(req.params.id)
    .then(found => {
      schedule = found
      if (schedule) {
        return schedule.update(req.body)
      } else {
        throw new RequestError(404, `Schedule ${req.params.id} does not exist`)
      }
    })
    .then(() => {
      log.info(`Successfully updated schedule ${req.params.id}`)
      sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, schedule, req.user)
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      if (!err.status) { err.status = 500 }
      log.error(`Error updating schedule ${req.params.id}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

/**
 * Delete schedule with specified UUID
 */
router.delete('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.SCHEDULES.DELETE.${req.params.uuid}`)

  if (!validator.isUUID(req.params.uuid)) {
    const message = `${req.params.uuid} is not a valid UUID`
    log.error(`Error getting schedule: ${message}`)
    res.status(400).json({ success: false, message: message})
    return
  }

  log.info(`Deleting schedule ${req.params.uuid}`)
  let schedule = undefined
  ScheduleModel.findById(req.params.uuid)
    .then(found => {
      schedule = found
      if (schedule) {
        return schedule.delete()
      } else {
        throw new RequestError(404, `Schedule with UUID ${req.params.uuid} does not exist`)
      }
    })
    .then(() => {
      log.info(`Successfully deleted schedule ${req.params.uuid}`)
      sendAuditEvent(EventSender.EVENT_TYPE_DELETE, schedule, req.user)
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      if (!err.status) { err.status = 500 }
      log.error(`Error deleting schedule ${req.params.uuid}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

module.exports = router
