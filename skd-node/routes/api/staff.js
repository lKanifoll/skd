const express = require('express')
const intel = require('intel')
const validator = require('validator')
const { v1: genUuid } = require('uuid')
const StaffModel = require('../../nosql/staff')
const AccessTokenModel = require('../../nosql/access-token')
const BiometryModel = require('../../nosql/biometry')
const ImageModel = require('../../nosql/image')
const StaffBioModel = require('../../nosql/staff-bio')
const RequestError = require('../../util/request-error')
const EventSender = require('../../util/event-sender')
const Notifier = require('../../util/notifier')
const sseEmitter = require('../../util/sse-emitter')
const remoteJobsCtl = require('../../util/jobs/remote-jobs-ctl')
const ZKTecoPushServer = require("../../util/zkteco/zkteco-push-server")
const HikVisionISAPI = require("../../util/hikvision/hikvision-isapi")
const CardModel = require("../../nosql/card")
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

    object_uuid: employee.uuid,
    author_role: user.role,
    author_login: user.login,
    author_name: user.author_full_name,
    author_link: user.author_link,
    author_image: user.author_image
  })
}

/**
 * Get staff by pages
 */
router.get('/', (req, res) => {
  const log = intel.getLogger('REST.API.STAFF.GET')

  StaffModel.readPage(req.query.page, req.query.page_size, req.query.filter)
    .then(staff => {
      res.status(200).json(staff.map(employee => {
        const data = employee.json()
        return data
      }))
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
      res.status(200).json(staff.map(employee => {
        const data = employee.json()
        return data
      }))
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
    res.status(400).json({
      success: false,
      message: 'At least one of search parameters (surname, name or filter) should be in request'
    })
    return
  }

  StaffModel.search(req.query)
    .then(search => {
      log.debug(`Found ${search.staff.length} employees`)
      search.staff = search.staff.map(employee => {
        const data = employee.json()
        return data
      })
      res.status(200).json(search)
    }).catch(err => {
    log.error(`Error searching for staff: ${err.message}`)
    res.status(500).json({ success: false, message: err.message })
  })
})

/**
 * Search for staff
 */
router.get('/multisearch', (req, res) => {
  const log = intel.getLogger('REST.API.STAFF.MULTISEARCH')

  if (!req.query.surname && !req.query.name && !req.query.filter) {
    log.error(`No search parameters in request query: ${JSON.stringify(req.query)}`)
    res.status(400).json({
      success: false,
      message: 'At least one of search parameters (surname, name or filter) should be in request'
    })
    return
  }

  StaffModel.multiSearch(req.query)
    .then(search => {
      log.debug(`Found ${search.staff.length} employees`)
      search.staff = search.staff.map(employee => {
        const data = employee.json()
        return data
      })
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
 * Get sorted by surname staff by pages
 */
 router.get('/sort', (req, res) => {
  const log = intel.getLogger('REST.API.STAFF.GET.SORT')

  StaffModel.readSortedPage(req.query.page, req.query.page_size, req.query.direction)
    .then(staff => {
      res.status(200).json(staff.map(employee => {
        const data = employee.json()
        return data
      }))
    })
    .catch(err => {
      log.error(err.message)
      res.status(err.status || 500).json({ success: false, message: err.message })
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
    res.status(400).json({ success: false, message: 'Invalid UUID' })
    return
  }

  StaffModel.findById(req.params.uuid)
    .then(employee => {
      if (employee) {
        const data = employee.json()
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
    if (!err.status) {
      err.status = 500
    }
    log.error(`Error adding new employee to staff: ${err.message}`)
    res.status(err.status).json({ success: false, message: err.message })
  })
})

/**
 * Add biometry convolution to staff
 */
router.post('/biometry/', async (req, res) => {
  const log = intel.getLogger('REST.API.STAFF.BIOMETRY_POST')
  const userId = req.body.user_uuid.toLowerCase()
  const biometryId = req.body.biometry_uuid.toLowerCase()
  let cardCode = req.body.card_code
  const req_id = genUuid()

  try {
    if (blockMap[biometryId]) {
      const message = `Biometry device ${biometryId} is busy`
      log.warning(message)
      res.status(409).json({ success: false, message: message })
      return
    }

    const user = await StaffModel.findById(userId)
    if (!user) {
      res.status(404).json({ success: false, message: `User ${userId} does not exist` })
      return
    }

    const bioDev = await BiometryModel.findById(biometryId)
    if (!bioDev) {
      res.status(404).json({ success: false, message: `Biometry device ${biometryId} does not exist` })
      return
    }

    const controller = await bioDev.getController()
    if (!controller) {
      log.warn(`Trying to get convolution from device ${bioDev.name} (${biometryId}), which is not connected to any controller`)
      res.status(400).json({
        success: false,
        message: `Устройство биометриии ${bioDev.name} (${biometryId}) не подключено ни к одному контроллеру`
      })
      return
    }

    const checkImage = bioDev.model.toLowerCase().includes("zkteco") || bioDev.model.toLowerCase().includes("hikvision isapi")
    if (checkImage) {
      await ImageModel.findById(user.uuid)
    }
    const biouser = await StaffBioModel.findById(user.uuid)
    if(biouser && biouser.json().card_code) {
      return res.status(409).json({ success: false, message: 'У вас уже есть привязанная биометрическая карта. Если вы хотите использовать другую, пожалуйста, отвяжите её' })
    }

    if (cardCode === 'virtual_card') {
      cardCode = await CardModel.createVirtual()
      const userData = user.json()
      userData.cards.push(cardCode)
      await user.update(userData)
    }

    if (cardCode && !(await AccessTokenModel.checkHasCard(userId, cardCode))) {
      res.status(404).json({ success: false, message: 'Bad card code' })
      return
    }

    log.info(`Starting getting biometry convolution for ${userId}`)

    const user_uuid = req.body.user_uuid.toLowerCase()
    const biometry_uuid = req.body.biometry_uuid.toLowerCase()
    const card_code = req.body.card_code

    userBiometryMap[req_id] = biometryId
    blockMap[biometryId] = { biometry_uuid, user_uuid, card_code }

    // Execute get convolution job
    const options = {
      user_uuid: userId,
      biometry_uuid: biometryId,
      biometry_model: bioDev.model,
      card_code: cardCode,
    }
    let jobId = null

    // ZKTeco specify
    if (options.biometry_model.toLowerCase().includes("zkteco")) {
      const addUserStatus = await ZKTecoPushServer.addUser(options.user_uuid, options.card_code)
      if (addUserStatus instanceof Error) {
        delete blockMap[userBiometryMap[req_id]]
        delete userBiometryMap[req_id]
        return res.status(addUserStatus.status || 500).json({ success: false, message: addUserStatus.message })
      }
      sseEmitter.sendMessage('staff_biometry', JSON.stringify({
        user_uuid: userId,
        biometry_uuid: biometryId,
        status: 'ZKTECO APPLY'
      }))
      delete blockMap[userBiometryMap[req_id]]
      delete userBiometryMap[req_id]
      return res.status(200).json({ success: true })
    }

    // Hikvision specify
    if (options.biometry_model.toLowerCase().includes("hikvision isapi")) {
      const addUserStatus = await HikVisionISAPI.addUserOnHikDevices(options.user_uuid, options.card_code).catch(e => Error(e))
      if (addUserStatus instanceof Error) {
        delete blockMap[biometryId]
        delete userBiometryMap[req_id]
        sseEmitter.sendMessage('staff_biometry', JSON.stringify({
          user_uuid: userId,
          biometry_uuid: biometryId,
          status: 'ERROR'
        }))
        return res.status(addUserStatus.status || 500).json({ success: false, message: addUserStatus.message })
      }
      sseEmitter.sendMessage('staff_biometry', JSON.stringify({
        user_uuid: userId,
        biometry_uuid: biometryId,
        status: addUserStatus
      }))
      delete blockMap[userBiometryMap[req_id]]
      delete userBiometryMap[req_id]
      return res.status(200).json({ success: true })
    }

    const onStatus = (id, _completeStatus, progress) => {
      if (id !== jobId) {
        return
      }

      if (progress === 50) {
        log.info(`Biometry device ${bioDev.model} (${biometryId}) ready to generate convolution`)
        sseEmitter.sendMessage('staff_biometry', JSON.stringify({
          user_uuid: userId,
          biometry_uuid: biometryId,
          status: 'READER READY'
        }))
      }
    }

    const onFinished = (id, completeStatus) => {
      if (id !== jobId) {
        return
      }

      remoteJobsCtl.off('jobStatusChanged', onStatus)
      remoteJobsCtl.off('jobFinished', onFinished)

      delete blockMap[userBiometryMap[req_id]]
      delete userBiometryMap[req_id]

      const stat = completeStatus[controller]
      if (stat.status === 'COMPLETED') {
        log.debug(`Successfully added biometry convolution to ${userId}`)
        Notifier.notify(Notifier.INFO, `Получена биометрическая информация пользователя ${user.full_name}`, Notifier.SERVICE, 'REST API сервис')

        sseEmitter.sendMessage('staff_biometry', JSON.stringify({
          user_uuid: userId,
          biometry_uuid: biometryId,
          status: 'GOT BIOMETRY DATA'
        }))
      } else {
        log.info(`Failed to get biometry convolution for ${userId}`)
        Notifier.notify(Notifier.WARN, `Не удалось получить биометрическую информацию пользователя ${user.full_name}`, Notifier.SERVICE, 'REST API сервис')

        sseEmitter.sendMessage('staff_biometry', JSON.stringify({
          user_uuid: userId,
          biometry_uuid: biometryId,
          status: 'ERROR',
          error: 'Ошибка считывателя'
        }))
      }
    }

    remoteJobsCtl.on('jobStatusChanged', onStatus)
    remoteJobsCtl.on('jobFinished', onFinished)
    jobId = remoteJobsCtl.executeRemoteJob(remoteJobsCtl.GET_CONVOLUTION_TYPE, options, [controller])

    res.status(200).json({ success: true })
  } catch (err) {
    delete blockMap[biometryId]
    delete userBiometryMap[req_id]

    log.error(`Unexpected error during adding biometry convolution: ${err.message}`)
    res.status(err.status || 500).json({ success: false, message: err.message })
  }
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
router.post('/:user_uuid/biometry_card/:card_code', async (req, res) => {
  const biouser = await StaffBioModel.findById(req.params.user_uuid).catch(err => err)
  if (biouser instanceof Error){
    return res.status(500).json({ success: false, message: biouser.message })
  }
  if (!biouser) {
    return res.status(500).json({ success: false, message: 'Пользователь не связан ни с одним биометрическим считывателем' })
  }
  StaffBioModel.setCardCode(req.params.user_uuid.toLowerCase(), req.params.card_code).then(async () => {
    try {
      // Это нужно для автоматической смены карты в хиках при перещелкивании в карточке сотрудника
      await HikVisionISAPI.updateUserOnHikDevices(req.params.user_uuid, req.params.card_code)
      res.status(200).json({ success: true })
    } catch (err) {
      res.status(500).json({ success: false, message: err.message })
    }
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

  if(req.body.biometry && req.body.biometry.card_code) {
    if(!req.body.cards.includes(req.body.biometry.card_code) && req.body.biometry.models.length) {
      return res.status(500).json({ success: false, message: `Карта связана с биометрией` })
    }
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
    res.status(400).send({ success: false, message: `"${req.params.uuid}" is not valid UUID` })
    return
  }

  let employee = null
  StaffModel.findById(uuid)
    .then(found => {
      if (!found) {
        throw new RequestError(404, `Employee ${req.params.uuid} does not exists`)
      }
      employee = found

      // eslint-disable-next-line promise/no-nesting
      return ImageModel.deleteById(uuid).catch(err => {
        if (err.status !== 404) {
          throw err
        }
      })
    })
    .then(() => employee.delete())
    .then(() => {
      log.info(`Successfully deleted employee ${req.params.uuid}`)

      // Send audit event
      // TODO EventSender.sendEvent - после тестирования сделать рефактор по входящим данным пользовател
      EventSender.sendEvent({
        reason: EventSender.EVENT_TYPE_DELETE,
        object_type: StaffModel.TYPE,
        object_id: employee.uuid,
        object_name: employee.full_name,
        author_id: req.user.login,

        object_uuid: employee.uuid,
        author_role: req.user?.role || '',
        author_login: req.user?.login || '',
        author_name: req.user?.author_full_name || '',
        author_link: req.user?.author_link || '',
        author_image: req.user?.author_image || ''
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
 * Delete all biometry data from staff
 */
router.delete('/:user_uuid/biometry', async (req, res) => {
  const user_uuid = req.params.user_uuid.toLowerCase()
  // TODO: Это всё запихнуть в StaffBioModel.deleteById
  // TODO: Проверять на типы считывателей
  try {
    await ZKTecoPushServer.deleteUser(user_uuid)
    await HikVisionISAPI.deleteUserFromHikDevices(user_uuid)
  } catch (err) {
    return res.status(err.status || 500).json({ success: false, message: err.message })
  }

  StaffBioModel.deleteById(user_uuid)
    .then(() => {
      res.status(200).json({ success: true, message: 'OK' })
    }).catch(err => {
    res.status(err.status || 500).json({ success: false, message: err.message })
  })
})

/**
 * Delete specified biometry from staff
 */
router.delete('/:user_uuid/biometry/:biometry_model', async (req, res) => {
  const user_uuid = req.params.user_uuid.toLowerCase()
  const biometry_model = req.params.biometry_model
  // TODO: Это всё запихнуть в StaffBioModel.deleteBioDataByModel (?)
  try {
    if (biometry_model.toLowerCase().includes("zkteco")) {
      await ZKTecoPushServer.deleteUser(user_uuid)
      return StaffBioModel.deleteById(user_uuid)
        .then(() => {
          res.status(200).json({ success: true, message: 'OK' })
        }).catch(err => {
        res.status(err.status || 500).json({ success: false, message: err.message })
      })
    }
    if (biometry_model.toLowerCase().includes("hikvision isapi")) {
      await HikVisionISAPI.deleteUserFromHikDevices(user_uuid)
      return StaffBioModel.deleteById(user_uuid)
        .then(() => {
          res.status(200).json({ success: true, message: 'OK' })
        }).catch(err => {
          res.status(err.status || 500).json({ success: false, message: err.message })
        })
    }
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message })
  }
  StaffBioModel.deleteBioDataByModel(user_uuid, biometry_model).then(() => {
    res.status(200).json({ success: true, message: 'OK' })
  }).catch(err => {
    res.status(500).json({ success: false, message: err.message })
  })
})

module.exports = router
