const router = require('express').Router()
const intel = require('intel')
const validator = require('validator')
const config = require('config')
const DeviceModel = require('../../nosql/device')
const EventSender = require('../../util/event-sender')
const RequestError = require('../../util/request-error')
const mqtt = require('mqtt')
const client = mqtt.connect(config.mqtt_server)
const topic = '/' + config.serial + config.hardware_events_topic
const { v1: genUuid } = require('uuid')

/**
 * Returns all devices in system [{device}, ...]
 */
router.get('/', (req, res) => {
  const log = intel.getLogger('REST.API.DEVICES.GET')

  DeviceModel.readPage(req.query.page, req.query.page_size)
    .then(devices => {
      res.status(200).json(devices.map(device => device.json()))
    })
    .catch(err => {
      log.error(`Error getting devices: ${err}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Get devices count
 */
router.get('/count', (_req, res) => {
  const log = intel.getLogger('REST.API.DEVICES.GET.COUNT')

  DeviceModel.count()
    .then(count => res.status(200).json({ count }))
    .catch(err => {
      log.error(`Error counting devices: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Get devices on specific controller
 */
router.get('/by_controller/:serial', (req, res) => {
  const log = intel.getLogger('REST.API.DEVICES.GET')

  DeviceModel.findByController(req.params.serial)
    .then(devices => res.status(200).json(devices.map(dev => dev.json())))
    .catch(err => {
      log.error(`Error getting devices on controller ${req.params.serial}: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Get devices controllers list
 */
router.get('/controllers_list', (_req, res) => {
  const log = intel.getLogger(`REST.API.DEVICES.CTLS`)

  DeviceModel.getControllersList()
    .then(ctls => res.status(200).json(ctls))
    .catch(err => {
      log.error(`Error getting devices controllers list: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Get devices with errors
 */
router.get('/have_errors', (req, res) => {
  const log = intel.getLogger('REST.API.DEVICES.ERROR')

  DeviceModel.readErrorPage(req.query.page, req.query.page_size)
    .then(devices => res.status(200).json(devices.map(dev => dev.json())))
    .catch(err => {
      log.error(`Error getting devices with errors: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Get devices with errors
 */
router.get('/have_notifications', (req, res) => {
  const log = intel.getLogger('REST.API.DEVICES.ERROR')

  DeviceModel.readNotificationsPage(req.query.page, req.query.page_size)
    .then(devices => res.status(200).json(devices.map(dev => dev.json())))
    .catch(err => {
      log.error(`Error getting devices with notifications: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Simulate hardware event
 */
 router.post('/action', (req, res) => {
  const log = intel.getLogger('REST.API.DEVICES.ACTION.POST')
  const { timestamp } = req.body

  if( timestamp < Date.now() - 3000 ){
    throw new RequestError(400, 'Event cannot be later than 3 seconds')
  }

  const message = JSON.stringify(req.body)
  client.publish(topic, message, { qos: 2 }, err => {
    if (err) {
      log.error(`Error sending event "${message}" to MQTT server: ${err}`)
    }

    res.status(200).json({ success: true, message: 'OK' })
    const uuid = genUuid()
    EventSender.sendEvent({
      reason: req.body.type,
      object_type: DeviceModel.TYPE,
      object_id: uuid,
      object_name: `аппаратное событие ${req.body.type} ${uuid}`,
      author_id: req.user.login,

      object_uuid: uuid,
      author_role: req.user?.role || '',
      author_login: req.user?.login || '',
      author_name: req.user?.author_full_name || '',
      author_link: req.user?.author_link || '',
      author_image: req.user?.author_image || ''
    })
  })
})

/**
 * Find device on controller by address
 */
router.get('/find', (req, res) => {
  const log = intel.getLogger('REST.API.DEVICES.FIND')

  DeviceModel.findByAddr(req.query.controller, req.query.device_address)
    .then(device => {
      if (!device) {
        res.status(404).json({ success: false, message: 'Specified device does not exist' })
        return
      }

      res.status(200).json(device.json())
    })
    .catch(err => {
      log.error(`Error getting device by address: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Get device by UUID
 */
router.get('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.DEVICES.GET.${req.params.uuid}`)

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    const message = `${req.params.uuid} is not valid UUID`
    log.error(`Error getting device: ${req.params.uuid} is not valid UUID`)
    res.status(400).json({ success: false, message })
    return
  }

  DeviceModel.findById(uuid)
    .then(device => {
      if (device) {
        res.status(200).json(device.json())
      } else {
        res.status(404).json({ success: false, message: `Устройство с UUID ${req.params.uuid} не было найдено`})
      }
    })
    .catch(err => {
      log.error(`Error getting device ${req.params.uuid}: ${err.message}`)
      res.status(500).json({ success: false, message: err.message})
    })
})

/**
 * Modify device data
 */
router.put('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.DEVICE.PUT.${req.params.uuid}`)

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    res.status(400).json({ success: false, message: `${req.params.uuid} is not valid UUID`})
    return
  }

  if (req.params.uuid !== req.body.uuid) {
    const message = `UUID from path (${req.params.uuid}) and body (${req.body.uuid}) mismatch!`
    log.error(message)
    res.status(400).json({ success: false, message: message })
  }

  req.body.subdevices.forEach(sub => delete sub.notification)

  let device = undefined
  DeviceModel.findById(uuid)
    .then(found => {
      device = found
      if (device) {
        const data = req.body

        if (data.baudrate != device.baudrate && device.controller !== config.serial) {
          throw new RequestError(404, `Device baudrate can be changed only through device's controller (${device.controller}) API`)
        }

        if (data.controller === device.controller && data.address === device.address) {
          return device.update(data)
        } else {
          const message = `Device params 'controller' and 'address' can't be changed from this API`
          log.error(message)
          throw new RequestError(400, message)
        }
      } else {
        res.status(404).json({ success: false, message: `Устройство с  UUID ${req.params.uuid} не было найдено`})
      }
    })
    .then(() => {
      log.debug(`Successfully updated device ${device.uuid} data`)
      // Send audit event
      // TODO EventSender.sendEvent - после тестирования сделать рефактор по входящим данным пользовател
      EventSender.sendEvent({
        reason: EventSender.EVENT_TYPE_MODIFY_DATA,
        object_type: DeviceModel.TYPE,
        object_id: device.uuid,
        object_name: `устройство #${config.serial}:${device.address}`,
        author_id: req.user.login,

        object_uuid: device.uuid,
        author_role: req.user?.role || '',
        author_login: req.user?.login || '',
        author_name: req.user?.author_full_name || '',
        author_link: req.user?.author_link || '',
        author_image: req.user?.author_image || ''
      })
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      log.error(`Error modifying device ${req.params.uuid}: ${err.message}`)
      res.status(500 || err.status).json({ success: false, message: err.message})
    })
})

/**
 * Delete device by uuid
 */
router.delete('/:uuid', (req, res) => {
  const log = intel.getLogger('REST.API.DEVICE.DELETE')

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    const message = `${req.params.uuid} is not a valid UUID`
    log.error(`Error deleting device: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  log.debug(`Deleting device ${req.params.uuid}`)
  let device = undefined
  DeviceModel.findById(uuid)
    .then(found => {
      device = found
      if (device) {
        return device.delete()
      } else {
        throw new RequestError(404, `Device ${req.params.uuid} does not exist`)
      }
    })
    .then(() => {
      log.info(`Successfully deleted device ${req.params.uuid}`)
      // Send audit event
      EventSender.sendEvent({
        reason: EventSender.EVENT_TYPE_DELETE,
        object_type: DeviceModel.TYPE,
        object_id: device.uuid,
        object_name: `устройство #${config.serial}:${device.address}`,
        author_id: req.user.login,

        object_uuid: device.uuid,
        author_role: req.user?.role || '',
        author_login: req.user?.login || '',
        author_name: req.user?.author_full_name || '',
        author_link: req.user?.author_link || '',
        author_image: req.user?.author_image || ''
      })
      res.status(200).json({ success: true })
    })
    .catch(err => {
      if (!err.status) { err.status = 500 }
      log.error(`Error deleting device ${req.params.uuid}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

module.exports = router
