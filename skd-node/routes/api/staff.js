const express = require('express')
const intel = require('intel')
const path = require('path')
const validator = require('validator')
const StaffModel = require(path.join(__dirname, '../../nosql/staff'))
const ImageModel = require(path.join(__dirname, '../../nosql/image'))
const RequestError = require(path.join(__dirname, '../../util/request-error'))
const EventSender = require(path.join(__dirname, '../../util/event-sender'))
const configurator = require(path.join(__dirname, '../../util/configurator'))
const Notifier = require(path.join(__dirname, '../../util/notifier'))
const LuaLoader = require(path.join(__dirname, '../../util/lua-loader'))
const dbManager = require(path.join(__dirname, '../../util/redis-manager'))
const config = require('config')
const replicator = require(path.join(__dirname, '../../util/replicator'))
const mqtt = require('mqtt')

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
 * Add new employee to staff
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.STAFF.POST')
  req.body.uuid = req.body.uuid.toLowerCase()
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

/**
 * Add biometry convolution to staff
 */
router.post('/biometry/', async (req, res) => {
  const log = intel.getLogger('REST.API.STAFF.BIOMETRY_POST')
  const user_uuid = req.body.user_uuid.toLowerCase()
  const biometry_uuid = req.body.biometry_uuid.toLowerCase()
  const req_id = req.body.req_id

  if (blockMap[`${user_uuid}:${biometry_uuid}`]) {
    log.warning(`Firmware update is already in progress, skipping new request`)
    res.status(401).json({ success: false, message: 'Conflict' })
    return
  }

  try {
    const employee = await StaffModel.findById(user_uuid)
    if (!employee) { res.status(400).json({ success: false, message: 'Employee does not exists' }); return }

    // const biometry = await BiometryModel.findById(biometry_uuid)
    // if (!biometry) { res.status(400).json({ success: false, message: 'Biometry does not exists' }); return }
  } catch (err) {
    log.error(`Error code: ${err.message}`)
    if (err.status) {
      res.status(err.status).json({ success: false, message: err.message })
    } else {
      res.status(500).json({ success: false, message: err.message })
    }
  }

  Notifier.notify(Notifier.INFO, 'Запуск получения биометрической информации пользователя', Notifier.SERVICE, 'REST API сервис')
  const key = `${user_uuid}:${biometry_uuid}`
  blockMap[key] = req_id
  userBiometryMap[req_id] = key

  const timer = setTimeout(() => {
    configurator.removeHandler(req_id)
  }, 60 * 1000)

  configurator.addHandler(req_id, reply => {
    configurator.removeHandler(req_id)
    clearTimeout(timer)

    delete blockMap[userBiometryMap[req_id]]
    delete userBiometryMap[req_id]

    const db = dbManager.createConnection(config.redis_main, log)
    db.exists(`token:${reply.user_uuid}:bio`, async (err, result) => {
      if (err) { return res.status(500).json({ success: false, message: 'Error biometry from user: ' + err.message }) }

      let scriptPath
      if (result) {
        scriptPath = 'staff/update-bio.lua'
      } else {
        scriptPath = 'staff/create-bio.lua'
      }

      await new Promise((resolve, reject) => {
        const sha = LuaLoader.getScriptSha(scriptPath)
        if (sha) {
          db.evalsha(sha, 1, reply.user_uuid, reply.data, (err, res) => {
            if (err) { reject(new Error(`Error ${scriptPath} script staff bio ${reply.user_uuid}: ${err}`)); return }
            db.quit()
            if (res) {
              if (res === 'ok') {
                replicator.replicate(`${scriptPath}`, [reply.user_uuid], [reply.data])
                  .catch(err => log.error(`Error sending '${scriptPath}' script command for replication: ${err.message}`))
                resolve()
              } else {
                reject(new RequestError(400, res[1]))
              }
            } else {
              reject(new RequestError(500, `Employee ${reply.user_uuid} undefined error`))
            }
          })
        } else {
          db.quit()
          reject(new Error(`'${scriptPath}' script is not present in db`))
        }
      })

      client.publish(config.api_access_topic, JSON.stringify({ type: 'API REQUEST', ...req.body, from_ip: req.ip }), { qos: 2 })
      res.status(200).json({ success: true, message: 'OK' })
    })

    // start sse **********************************************
    const client = mqtt.connect(config.mqtt_server)
    client.on('connect',
      () => client.publish(
        '/' + config.serial + config.notification_events_topic, JSON.stringify({
          type: 'SEND BIOMETRY CONVOLUTION',
          data: reply.data,
          user_uuid: reply.user_uuid,
          biometry_uuid: reply.biometry_uuid
        }), { qos: 2 },
        () => client.end()
      )
    )
    // end   sse **********************************************
  })

  configurator.sendRequest({ type: 'GET BIOMETRY CONVOLUTION', biometry_uuid, user_uuid, req_id })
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
      if (err.status) {
        res.status(err.status).json({ success: false, message: err.message })
      } else {
        res.status(500).json({ success: false, message: err.message })
      }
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
      if (err.status) {
        res.status(err.status).json({ success: false, message: err.message })
      } else {
        res.status(500).json({ success: false, message: err.message })
      }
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

  log.info(`Editing employee ${req.params.uuid} with data: ${JSON.stringify(req.body)}`)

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
      if (err.status) {
        res.status(err.status).json({ success: false, message: err.message })
      } else {
        res.status(500).json({ success: false, message: err.message })
      }
    })
})

/**
 * Delete employee
 */
router.delete('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.STAFF.DELETE.${req.params.uuid}`)

  log.debug(`Deleting emplyee ${req.params.uuid}`)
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

module.exports = router
