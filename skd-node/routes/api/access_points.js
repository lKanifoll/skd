const router = require('express').Router()
const intel = require('intel')
const validator = require('validator')
const RequestError = require('../../util/request-error')
const EventSender = require('../../util/event-sender')
const JsonSchemaValidator = require('../../util/json-schema-validator')
const AccessPointModel = require('../../nosql/access-point')
const DeviceModel = require('../../nosql/device')

const EXT_ACCESS_CONFIRMATION_MAP = { '0': 'NEVER' , '1': 'NOT_ENOUGH_PRIVILEGE'}

const sendAuditEvent = (reason, point, user) => {
  // Send audit event
  EventSender.sendEvent({
    reason: reason,
    object_type: AccessPointModel.TYPE,
    object_id: point.uuid,
    object_name: `ТП "${point.name}"`,
    author_id: user.login,

    object_uuid: point.uuid,
    author_role: user.role,
    author_login: user.login,
    author_name: user.author_full_name,
    author_link: user.author_link,
    author_image: user.author_image
  })
}

/**
 * Get all access points in system
 */
router.get('/', (_req, res) => {
  const log = intel.getLogger('REST.API.ACCESS_POINT.GET')
  AccessPointModel.readAll()
    .then(async (points) => {
      if(_req.query.alert_state) points = AccessPointModel.filterPointsByAlertState(points)
      try {
        if(_req.query.failure_state) points = await AccessPointModel.filterPointsByFailureState(points)
      } catch (err){
        log.error(`Error reading access points data from db: ${err}`)
        res.status(500).json({ success: false, message: err.message })
      }
      res.status(200).json(points.map(point => {
        const data = point.json()

        if(EXT_ACCESS_CONFIRMATION_MAP[data.external_access_confirmation] ) {
          data.external_access_confirmation = EXT_ACCESS_CONFIRMATION_MAP[data.external_access_confirmation]
        }

        if (data.pin_code) { data.pin_code = '********' }
        return data
      }))
    })
    .catch(err => {
      log.error(`Error reading access points data from db: ${err}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Get all self points in system
 */
router.get('/self', (_req, res) => {
  const log = intel.getLogger('REST.API.ACCESS_POINT_SELF.GET')
  AccessPointModel.readSelfAll()
    .then(async (points) => {
      res.status(200).json(points.map(point => {
        const data = point.json()
        if(EXT_ACCESS_CONFIRMATION_MAP[data.external_access_confirmation] ) {
          data.external_access_confirmation = EXT_ACCESS_CONFIRMATION_MAP[data.external_access_confirmation]
        }
        if (data.pin_code) { data.pin_code = '********' }
        return data
      }))
    })
    .catch(err => {
      log.error(`Error reading access points data from db: ${err}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Get extended parameters description
 */
router.get('/ext_parameters', (_req, res) => {
  res.status(200).json(AccessPointModel.getExtParamsDsc())
})

/**
 * Get sections description from extended parameters
 */
router.get('/ext_parameters/sections', (_req, res) => {
  res.status(200).json(AccessPointModel.getExtParamsSectionsDsc())
})

/**
 * Get schema for access point type
 */
router.get('/schema/:type', (req, res) => {
  const log = intel.getLogger(`REST.API.ACCESS_POINT_SCHEMA.GET.${req.params.type}`)
  AccessPointModel.getSchemaByType(req.params.type)
    .then((schema) => res.json({
      success: true,
      message: schema
    }))
    .catch((err) => {
      log.error(`${err.message} ${err.stack}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Get specified access point
 */
router.get('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.ACCESS_POINT.GET.${req.params.uuid}`)

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    const message = `Invalid UUID ${req.params.uuid}`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }

  AccessPointModel.findById(uuid)
    .then(async point => {
      if (point) {
        const data = point.json()
        if (data.pin_code) { data.pin_code = '********' }
        // слой совместимости со старыми версиями
        if (!Object.prototype.hasOwnProperty.call(data, 'controller')) {
          const [ device ] = (await AccessPointModel.readPointDevices(point))
          if (device) {
            const { controller } = await DeviceModel.findById(device.device)
            data.controller = controller
          }
        }
        // ****************************************
        res.status(200).json(data)
      } else {
        res.status(404).json({ success: false, message: `Access point with UUID ${req.params.uuid} does not exist` })
      }
    })
    .catch(err => {
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Set access point state
 */
router.post('/:uuid/state/:state', async (req, res) => {
  const log = intel.getLogger(`REST.API.ACCESS_POINT.STATE`)

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    log.error(`Error setting access point state: ${req.params.uuid} is not a valid UUID`)
    res.status(400).json({ success: false, message: `${req.params.uuid} is not a valid UUID` })
    return
  }

  try {
    const point = await AccessPointModel.findById(uuid)
    if (!point) {
      throw new RequestError(404, `Access point ${req.params.uuid} does not exist`)
    }
    const schema = await AccessPointModel.getSchemaByType(point.data_.type)
    const mode = point.data_.mode || 'default'
    const jsonSchema = schema[mode].schema
    const valid = JsonSchemaValidator.validateAndFilterData(point.json(), jsonSchema)
    if (!valid) {
      log.error(`JSON Schema validation error: ${valid}`)
      throw new RequestError(400, `Переданы некорректные данные: ${valid}`)
    }

    const data = { ...point.json() }
    data.state = req.params.state

    await point.update(data)

    log.info(`Successfully set state of point ${uuid} to ${req.params.state}`)
    sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_TOKEN, point, req.user)
    res.status(200).json({ success: true, message: 'OK' })
  } catch (err) {
    log.error(`Error setting access point state: ${err.message}`)
    res.status(err.status || 500).json({ success: false, message: err.message })
  }
})

/**
 * Add new access point
 */
router.post('/:type', async (req, res) => {
  const log = intel.getLogger(`REST.API.ACCESS_POINT.${req.params.type}.POST`)

  const uuid = req.body.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    log.error(`Error creating access point: ${req.body.uuid} is not a valid UUID`)
    res.status(400).json({ success: false, message: `${req.body.uuid} is not a valid UUID` })
    return
  }
  req.body.uuid = uuid
  try {
  const schema = await AccessPointModel.getSchemaByType(req.params.type)
  const mode = req.body.mode || 'default'
  const jsonSchema = schema[mode].schema
  const valid = JsonSchemaValidator.validateAndFilterData(req.body, jsonSchema)
  if (!valid) {
    log.error(`JSON Schema validation error: ${valid}`)
    throw new RequestError(400, `Переданы некорректные данные: ${valid}`)
  }
  } catch (err) {
    log.error(`${err.message}`)
    throw new RequestError(500, err.message)
  }
  log.info(`JSON Schema valid`)
  // Devices uuids to lowercase
  for (const param of AccessPointModel.PARAMS_ARE_DEVICES) {
    const value = req.body[param]
    if (value) {
      req.body[param] = value.toLowerCase()
    }
  }

  const point = new AccessPointModel(req.body)
  point.create()
    .then(() => {
      log.info(`Successfully added new access point ${JSON.stringify(point.json())}`)
      sendAuditEvent(EventSender.EVENT_TYPE_CREATE, point, req.user)
      res.status(201).json({ success: true })
    })
    .catch(err => {
      if (err.status) { res.status(err.status) }
      else { res.status(500) }
      log.error(`Error posting new access_point: ${err.message}`)
      res.json({ success: false, message: err.message })
    })
})

/**
 * Modify access point
 */
router.put('/:type/:uuid', async (req, res) => {
  const log = intel.getLogger(`REST.API.ACCESS_POINT.${req.params.type}.PUT`)
  if (req.body.type === 'lift') {
    req.body.floors = JSON.stringify(req.body.floors)

    // if (req.body.floors_list && typeof(req.body.floors_list) != 'string') req.body.floors_list = req.body.floors_list.join(',')
    // delete req.body.floors
  }
  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    const message = `${req.params.uuid} is not a valid UUID`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }

  if (req.params.uuid !== req.body.uuid) {
    const message = `UUID from path (${req.params.uuid}) and body (${req.body.uuid}) mismatch!`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }

  // Devices uuids to lowercase
  for (const param of AccessPointModel.PARAMS_ARE_DEVICES) {
    const value = req.body[param]
    if (value) {
      req.body[param] = value.toLowerCase()
    }
  }

  let point = undefined
  let stateChanged = false
  const schema = await AccessPointModel.getSchemaByType(req.params.type)
  const mode = req.body.mode || 'default'
  const jsonSchema = schema[mode].schema
  const additionalParams = jsonSchema.properties.additional_params_list.items
  const valid = JsonSchemaValidator.validateAndFilterData(req.body, jsonSchema)
  if (!valid) {
    log.error(`JSON Schema validation error: ${valid}`)
    throw new RequestError(400, `Переданы некорректные данные: ${valid}`)
  }
  log.info(`JSON Schema valid`)
  AccessPointModel.findById(uuid)
    .then(async (found) => {
      point = found
      if (point) {
        log.debug(`Updating access point ${req.params.uuid} with: ${JSON.stringify(req.body)}`)
        req.body.uuid = uuid
        stateChanged = req.body.state !== point.state
        if(stateChanged){
          const devices = await AccessPointModel.readPointDevices(point)
          const isFailurePoint = devices.some(device => device.error_status)
          if(isFailurePoint){
            throw new RequestError(400, 'Команда не выполнена по причине неисправности компонентов точки доступа')
          }
        }
        return point.update(req.body, '',  additionalParams, jsonSchema)
      } else {
        throw new RequestError(404, `Access point ${req.params.uuid} does not exist`)
      }
    })
    .then(() => {
      log.info(`Successfully updated access point ${req.params.uuid}`)
      if (!stateChanged) { sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, point, req.user) }
      if (stateChanged) { sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_TOKEN, point, req.user) }
      res.status(200).json({ success: true })
    })
    .catch(err => {
      if (err.status) { res.status(err.status) }
      else { res.status(500) }
      log.error(`Error modifying access point ${req.params.uuid}: ${err.message}`)
      res.json({ success: false, message: err.message })
    })
})

/**
 * Delete access point
 */
router.delete('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.ACCESS_POINT.${req.params.uuid}`)

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    const message = `${req.params.uuid} is not valid UUID`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }

  log.debug(`Deleting access point ${req.params.uuid}`)

  let point = undefined
  AccessPointModel.findById(uuid)
    .then(found => {
      point = found
      if (point) {
        return point.delete()
      } else {
        throw new RequestError(404, `Access point ${req.params.uuid} does not exist`)
      }
    })
    .then(() => {
      log.info(`Successfully deleted access point ${point.uuid}`)
      sendAuditEvent(EventSender.EVENT_TYPE_DELETE, point, req.user)
      res.status(200).json({ success: true })
    })
    .catch(err => {
      if (err.status) { res.status(err.status) }
      else { res.status(500) }
      log.error(`Error deleting access point ${req.params.uuid}: ${err.message}`)
      res.json({ success: false, message: err.message })
    })
})

module.exports = router
