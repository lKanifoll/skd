const express = require('express')
const intel = require('intel')
const path = require('path')
const validator = require('validator')
const StaffModel = require(path.join(__dirname, '../../nosql/staff'))
const AccessTokenModel = require(path.join(__dirname, '../../nosql/access-token'))
const BiometryModel = require(path.join(__dirname, '../../nosql/biometry'))
const ImageModel = require(path.join(__dirname, '../../nosql/image'))
const StaffBioModel = require(path.join(__dirname, '../../nosql/staff-bio'))
const RequestError = require(path.join(__dirname, '../../util/request-error'))
const EventSender = require(path.join(__dirname, '../../util/event-sender'))
const configurator = require(path.join(__dirname, '../../util/configurator'))
const Notifier = require(path.join(__dirname, '../../util/notifier'))
const dbManager = require(path.join(__dirname, '../../util/redis-manager'))
const config = require('config')
const sseEmitter = require(path.join(__dirname, '../../util/sse-emitter'))
const { v1: genUuid } = require('uuid')

const router = express.Router()
const blockMap = {}
const userBiometryMap = {}

const sendAuditEvent = (reason, employee, user) => {
  EventSender.sendEvent({
    reason: reason,
    object_type: StaffModel.TYPE,
    object_id: employee.uuid,
    object_name: employee.full_name,
    author_id: user.login,
    author_name: user.login
  })
}

/**
 * Get staff by pages
 */
router.get('/', (req, res) => {
  const log = intel.getLogger('REST.API.STAFF.GET')

  StaffModel.readPage(req.query.page, req.query.page_size, req.query.filter)
    .then(staff => {
      res.status(200).json(staff.map(employee => { const data = employee.json(); data.pin = data.pin ? '********' : ''; return data }))
    })
    .catch(err => {
      log.error(err.message)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Get banned staff
 */
router.get('/banned/', (req, res) => {
  const log = intel.getLogger('REST.API.STAFF.GET')

  StaffModel.readAllBanned()
    .then(staff => {
      res.status(200).json(staff.map(employee => { const data = employee.json(); data.pin = data.pin ? '********' : ''; return data }))
    })
    .catch(err => {
      log.error(err.message)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Search for staff
 */
router.get('/search', (req, res) => {
  const log = intel.getLogger('REST.API.STAFF.SEARCH')

  if (!req.query.surname && !req.query.name && !req.query.filter) {
    log.error(`No search parameters in request query: ${JSON.stringify(req.query)}`)
    res.status(400).json({ success: false, message: 'At least one of search parameters (surname, name or filter) should be in request' })
    return
  }

  StaffModel.search(req.query)
    .then(search => {
      log.debug(`Found ${search.staff.length} employees`)
      search.staff = search.staff.map(employee => { const data = employee.json(); data.pin = data.pin ? '********' : ''; return data })
      res.status(200).json(search)
    }).catch(err => {
      log.error(`Error searching for staff: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})


/**
 * Get staff count
 */
router.get('/count', (req, res) => {
  const log = intel.getLogger(`REST.API.STAFF.GET.COUNT`)
  log.debug('Getting staff count')

  StaffModel.count(req.query.filter)
    .then(count => res.status(200).json({ count }))
    .catch(err => {
      const message = `Error getting staff count: ${err.message}`
      log.error(message)
      res.status(500).json({ success: false, message })
    })
})

/**
 * Get employee by UUID
 */
router.get('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.STAFF.GET.${req.params.uuid}`)
  log.debug(`Searching for employee ${req.params.uuid}`)

  // Validate uuid
  if (!validator.isUUID(req.params.uuid)) {
    log.error(`"${req.params.uuid}" is not valid UUID!`)
    res.status(400).json({ success: false, message: 'Invalid UUID'})
    return
  }

  StaffModel.findById(req.params.uuid)
    .then(employee => {
      if (employee) {
        const data = employee.json()
        data.pin = data.pin ? '********' : ''
        res.status(200).json(data)
      } else {
        throw new RequestError(404, `Employee with UUID ${req.params.uuid} was not found`)
      }
    }).catch(err => {
      log.error(`Error getting employee: ${err.message}`)
      res.status(500)
      if (err.status) {
        res.status(err.status)
      }
      res.json({ success: false, message: err.message })
    })
})

/**
 * Get biometry status
 */
router.get('/biometry/status', (req, res) => {
  res.status(200).json({
    readers_in_use: Object.keys(blockMap).map(key => blockMap[key]),
  })
})

router.get('/:user_uuid/last_access', async (req, res) => {
  try {
    const data = await StaffModel.getLastAccess(req.params.user_uuid)
    if (data) {
      data.timestamp = Number.parseInt(data.ts, 10)
      delete data.ts
      res.status(200).json(data)
    } else {
      res.status(200).json({})
    }

  } catch (err) {
    res.status(500).json({ success: false, message: `${err.message}` })
  }

})

/**
 * Add new employee to staff
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.STAFF.POST')
  req.body.uuid = req.body.uuid.toLowerCase()
  req.body.access_profile = req.body.access_profile.toLowerCase()
  req.body.access_point = req.body.access_point.toLowerCase()

  const employee = new StaffModel(req.body)

  log.info(`Adding staff: ${JSON.stringify(employee.json())}`)

  if (!validator.isUUID(employee.uuid)) {
    const message = `"${employee.uuid}" is not valid UUID!`
    log.error(`Error adding new employee to staff: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  employee.create().then(() => {
    log.info(`Successfully added new employee ${employee.uuid} to staff`)
    sendAuditEvent(EventSender.EVENT_TYPE_CREATE, employee, req.user)
    res.status(201).json({ success: true })
  }).catch(err => {
    if (!err.status) { err.status = 500 }
    log.error(`Error adding new employee to staff: ${err.message}`)
    res.status(err.status).json({ success: false, message: err.message })
  })
})

function biometryRequestIsBlocked(res, biometry_uuid, log) {
  if (blockMap[biometry_uuid]) {
    const warningMsg = 'Biometry request is already in progress, skipping new request'
    log.warning(warningMsg)
    res.status(409).json({ success: false, message: warningMsg })
    return true
  }

  return false
}

async function modelByIdExists(id, Model, res, log) {
  try {
    const model = await Model.exists(id)
    if (!model) {
      res.status(400).json({success: false, message: `${Model.MODEL_DESCRIPTION()} does not exists`});
      return false
    }
    return true
  } catch (err) {
    log.error(`Error code: ${err.message}`)
    res.status(err.status ? err.status : 500).json({ success: false, message: err.message })
    return false
  }
}

function sendRequestAllowForGetBiometry(biometry_uuid, user_uuid, paramsToAddInBase, req_id, log) {
  const timer = setTimeout(() => {
    configurator.removeHandler(req_id)
    delete blockMap[userBiometryMap[req_id]]
    delete userBiometryMap[req_id]

    Notifier.notify(Notifier.WARN, 'Не удалось получить биометрическую информацию пользователя', Notifier.SERVICE, 'REST API сервис')

    sseEmitter.sendMessage('staff_biometry', JSON.stringify({
      user_uuid: user_uuid,
      biometry_uuid: biometry_uuid,
      status: 'ERROR',
      error: 'Превышено время ожидания'
    }))
  }, 60 * 1000)

  configurator.addHandler(req_id, async reply => {
    switch(reply.biometryState) {
      case 'allow':
        log.debug('biometryState = allow')

        sseEmitter.sendMessage('staff_biometry', JSON.stringify({
          user_uuid: reply.user_uuid,
          biometry_uuid: reply.biometry_uuid,
          status: 'READER READY'
        }))
        return
      case 'gotConvolution': {
        configurator.removeHandler(req_id)
        clearTimeout(timer)

        log.debug('biometryState = gotConvolution')

        delete blockMap[userBiometryMap[req_id]]
        delete userBiometryMap[req_id]

        const staffBioExists = await StaffBioModel.exists(reply.user_uuid)

        if (staffBioExists) {
          const model = await StaffBioModel.findById(reply.user_uuid)
          model.data_[paramsToAddInBase.biometry_model] = reply.data
          if (paramsToAddInBase.card_code) {
            model.data_.card_code = paramsToAddInBase.card_code
          }
          await model.update(model.json())
        } else {
          const model = new StaffBioModel({uuid: reply.user_uuid})
          model.data_[paramsToAddInBase.biometry_model] = reply.data
          if (paramsToAddInBase.card_code) {
            model.data_.card_code = paramsToAddInBase.card_code
          }
          await model.create()
        }

        log.debug('Successfully wrote biometry convolution to db')

        Notifier.notify(Notifier.INFO, 'Биометрическая информация пользователя получена', Notifier.SERVICE, 'REST API сервис')

        sseEmitter.sendMessage('staff_biometry', JSON.stringify({
          user_uuid: reply.user_uuid,
          biometry_uuid: reply.biometry_uuid,
          status: 'GOT BIOMETRY DATA'
        }))
        break
      }
      default:
        configurator.removeHandler(req_id)
        clearTimeout(timer)

        delete blockMap[userBiometryMap[req_id]]
        delete userBiometryMap[req_id]

        log.info('Разрешение на считывание биометрической информации пользователя не получено')

        Notifier.notify(Notifier.WARN, 'Биометрическая информация пользователя не получена', Notifier.SERVICE, 'REST API сервис')

        sseEmitter.sendMessage('staff_biometry', JSON.stringify({
          user_uuid: reply.user_uuid,
          biometry_uuid: reply.biometry_uuid,
          status: 'ERROR',
          error: 'Ошибка считывателя'
        }))
        break
    }
  })

  configurator.sendRequest({ type: 'GET BIOMETRY CONVOLUTION', biometry_uuid, user_uuid, req_id })
}

/**
 * Add biometry convolution to staff
 */
router.post('/biometry/', async (req, res) => {
  const log = intel.getLogger('REST.API.STAFF.BIOMETRY_POST')
  const user_uuid = req.body.user_uuid.toLowerCase()
  const biometry_uuid = req.body.biometry_uuid.toLowerCase()
  const card_code = req.body.card_code

  const req_id = genUuid()

  if (biometryRequestIsBlocked(res, biometry_uuid, log) ) { return }
  if (!await modelByIdExists(user_uuid, StaffModel, res, log)) { return }
  if (!await modelByIdExists(biometry_uuid, BiometryModel, res, log)) { return }

  log.info('Запуск получения разрешения на считывание биометрической информации пользователя')
  userBiometryMap[req_id] = biometry_uuid
  blockMap[biometry_uuid] = { biometry_uuid, user_uuid, card_code }

  const biometry_model = await new Promise((resolve, reject) => { // biometry_model
    const db = dbManager.createConnection(config.redis_main, log)
    db.hget(`${BiometryModel.DB_NAMESPACE}${biometry_uuid}`, 'model', (err, res) => {
      if (err) {
        db.quit()
        reject(new Error(`Error reading biometry model from db: ${err}`)) }
      else {
        db.quit()
        resolve(res)
      }
    })
  })

  if (card_code && ! (await AccessTokenModel.checkHasCard(user_uuid, card_code))) {
    res.status(404).json({ success: false, message: 'Bad card code' })
    return
  }

  log.debug(`Data of sendRequestAllowForGetBiometry: req_id:${req_id}`)
  sendRequestAllowForGetBiometry(biometry_uuid, user_uuid, { biometry_model, card_code }, req_id, log)

  res.status(200).json({ success: true })
})

/**
 * Put banned status employee
 */
router.put('/ban/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.STAFF.PUT.${req.params.uuid}`)

  let employee = undefined
  StaffModel.findById(req.params.uuid)
    .then(found => {
      employee = found
      if (employee) {
        employee.banned = true
        return employee.update(employee.json())
      } else {
        throw new RequestError(404, `Employee does not exists`)
      }
    })
    .then(() => {
      if (employee.token_modified) {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_TOKEN, employee, req.user)
      }
      if (employee.data_modified) {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, employee, req.user)
      }

      res.status(200).json({ success: true })
    })
    .catch(err => {
      log.error(`Error editing employee: ${err.message}`)
      res.status(err.status ? err.status : 500).json({ success: false, message: err.message })
    })
})

/**
 * Add card code to employee
 */
router.post('/:user_uuid/biometry_card/:card_code', (req, res) => {
  StaffBioModel.addCardCode(req.params.user_uuid.toLowerCase(), req.params.card_code).then(() => {
    res.status(200).json({ success: true })
  }).catch(err => {
    res.status(500).json({ success: false, message: err.message })
  })
})

/**
 * Put banned status employee
 */
router.put('/unban/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.STAFF.PUT.${req.params.uuid}`)

  let employee = undefined
  StaffModel.findById(req.params.uuid)
    .then(found => {
      employee = found
      if (employee) {
        employee.banned = false
        return employee.update(employee.json())
      } else {
        throw new RequestError(404, `Employee does not exists`)
      }
    })
    .then(() => {
      if (employee.token_modified) {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_TOKEN, employee, req.user)
      }
      if (employee.data_modified) {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, employee, req.user)
      }

      res.status(200).json({ success: true })
    })
    .catch(err => {
      log.error(`Error editing employee: ${err.message}`)
      res.status(err.status ? err.status : 500).json({ success: false, message: err.message })
    })
})

/**
 * Edit employee
 */
router.put('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.STAFF.PUT.${req.params.uuid}`)
  if (req.params.uuid !== req.body.uuid) {
    log.error(`UUID path and body parameters mismatch!, path: ${req.params.uuid}, body: ${req.body.uuid}`)
    res.status(400).json({ success: false, message: 'Неверный запрос' })
    return
  }

  req.body.access_profile = req.body.access_profile.toLowerCase()
  req.body.access_point = req.body.access_point.toLowerCase()

  let employee = undefined
  StaffModel.findById(req.params.uuid)
    .then(found => {
      employee = found
      if (employee) {
        return employee.update(req.body)
      } else {
        throw new RequestError(404, `Employee does not exists`)
      }
    })
    .then(() => {
      if (employee.token_modified) {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_TOKEN, employee, req.user)
      }
      if (employee.data_modified) {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, employee, req.user)
      }

      res.status(200).json({ success: true })
    })
    .catch(err => {
      log.error(`Error editing employee: ${err.message}`)
      res.status(err.status ? err.status : 500).json({ success: false, message: err.message })
    })
})

/**
 * Delete employee
 */
router.delete('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.STAFF.DELETE.${req.params.uuid}`)

  log.debug(`Deleting employee ${req.params.uuid}`)
  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    log.error(`Error deleting employee: "${req.params.uuid}" is not valid UUID!`)
    res.status(400).send({ success: false, message: `"${req.params.uuid}" is not valid UUID`})
    return
  }

  let employee = null
  StaffModel.findById(uuid)
    .then(found => {
      if (!found) { throw new RequestError(404, `Employee ${req.params.uuid} does not exists`) }
      employee = found

      // eslint-disable-next-line promise/no-nesting
      return ImageModel.deleteById(uuid).catch(err => {
        if (err.status !== 404) { throw err }
      })
    })
    .then(() => employee.delete())
    .then(() => {
      log.info(`Successfully deleted employee ${req.params.uuid}`)

      // Send audit event
      EventSender.sendEvent({
        reason: EventSender.EVENT_TYPE_DELETE,
        object_type: StaffModel.TYPE,
        object_id: employee.uuid,
        object_name: employee.full_name,
        author_id: req.user.login,
        author_name: req.user.login
      })
      res.status(200).json({ success: true, message: 'OK' })
    }).catch(err => {
      log.error(`Error deleting employee ${req.params.uuid}: ${err.message}`)
      res.status(500 || err.status).json({ success: false, message: err.message })
    })
})

/**
 * Delete card code from employee
 */
router.delete('/:user_uuid/biometry_card', (req, res) => {
  StaffBioModel.deleteCardCode(req.params.user_uuid.toLowerCase()).then(() => {
    res.status(200).json({ success: true })
  }).catch(err => {
    res.status(500).json({ success: false, message: err.message })
  })
})

/**
 * Delete full biometry from staff
 */
router.delete('/:user_uuid/biometry', (req, res) => {
  const user_uuid = req.params.user_uuid.toLowerCase()

  StaffBioModel.deleteById(user_uuid).then(() => {
    res.status(200).json({ success: true, message: 'OK' })
  }).catch(err => {
    res.status(500).json({ success: false, message: err.message })
  })
})

/**
 * Delete specified biometry from staff
 */
router.delete('/:user_uuid/biometry/:biometry_model', (req, res) => {
  const user_uuid = req.params.user_uuid.toLowerCase()
  const biometry_model  = req.params.biometry_model

  StaffBioModel.deleteSpecifyBio(user_uuid, biometry_model).then(() => {
    res.status(200).json({ success: true, message: 'OK' })
  }).catch(err => {
    res.status(500).json({ success: false, message: err.message })
  })
})

module.exports = router
