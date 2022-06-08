const router = require('express').Router()
const config = require('config')
const intel = require('intel')
const mqtt = require('mqtt')
const path = require('path')
const validator = require('validator')
const DeviceSearchModel = require(path.join(__dirname, '../../nosql/device-search'))
const EventSender = require(path.join(__dirname, '../../util/event-sender'))
const DeviceModel = require(path.join(__dirname, '../../nosql/device'))
const configurator = require(path.join(__dirname, '../../util/configurator'))

const log = intel.getLogger('REST.API.DEVICE_SEARCH')
const cmdTopic = '/' + config.serial + config.device_search_cmd
const eventsTopic = '/' + config.serial + config.device_search_events

const SEARCH_TIMEOUT = 60000

// Search state
let currentSearch = null

// Configure MQTT
const client = mqtt.connect(config.mqtt_server)
client.on('connect', () => {
  log.info(`Successfully connected to mqtt server "${config.mqtt_server}"`)
  client.subscribe(eventsTopic, err => {
    if (err) {
      log.error(`Error subscribing to device search events topic "${eventsTopic}": ${err.message}`)
    }
  })
})

client.on('error', err => {
  log.error(`MQTT error: ${err.message}`)
})

// Handle device search event
client.on('message', async (_topic, message) => {
  try {
    log.verbose(`Got new device search event: ${message}`)
    const event = JSON.parse(message)

    // Update search timeout
    if (currentSearch) {
      clearTimeout(currentSearch.timer)
      currentSearch.timer = setTimeout(() => {
        currentSearch = null
      }, SEARCH_TIMEOUT)
    }

    // Add new found device
    if (event.type === 'FOUND') {
      const attachedDevices = await DeviceModel.findByController(config.serial)
          .then(devices => devices.map(dev => dev.json()))
          .catch(err => {
            log.error(`Error getting devices on controller ${config.serial}: ${err.message}`)
            return err
          })
      if(attachedDevices.length){
        const [hasDevice] = attachedDevices.filter((device) => device.address === event.device.address)
        if(hasDevice && event.device.subdevices.length > hasDevice.subdevices.length){
          DeviceModel.findById(hasDevice.uuid)
              .then((device) => {
                const data = Object.assign({}, device.json())
                const newDevice = {
                  address: data.address,
                  baudrate: data.baudrate,
                  name: data.name,
                  uuid: hasDevice.uuid,
                  subdevices: data.subdevices
                }
                const subsMap = {}
                newDevice.subdevices.forEach(sub => {
                  subsMap[sub.address] = sub.name
                })
                newDevice.subdevices = subsMap
                device.delete()
                return DeviceSearchModel.saveFoundDevice(newDevice)
              })
              .catch((e) => {
                return e
              })
        }
      }
      DeviceSearchModel.addFoundDevice(event.timestamp, event.device)
        .catch(err => {
          log.error(`Error adding newly found device, event: ${message}, error: ${err}`)
        })

      // Automatic update subdevices list if new items found
      const attachedDevices = await DeviceModel.findByController(config.serial)
        .then(devices => devices.map(dev => dev.json()))
        .catch(err => err)
      if (attachedDevices instanceof Error) {
        return log.error(`Error getting devices on controller ${config.serial}: ${attachedDevices.message}`)
      }

      if (attachedDevices.length) {
        const [hasDevice] = attachedDevices.filter((device) => device.address === event.device.address)
        if (hasDevice && event.device.subdevices.length > hasDevice.subdevices.length) {
          const eventSubDevicesMap = {}
          event.device.subdevices.forEach((subDevice) => {
            eventSubDevicesMap[subDevice.address] = subDevice
          })
          const lostSubDevs = hasDevice.subdevices.filter((subDevice) => !eventSubDevicesMap[subDevice.address])
          if (!lostSubDevs.length) {
            const device = await DeviceModel.findById(hasDevice.uuid).catch(e => e)
            if (device instanceof Error) {
              return log.error(`Error reading device info for uuid: ${device.message}`)
            }
            const data = Object.assign({}, device.json())
            const newDevice = {
              address: data.address,
              baudrate: data.baudrate,
              name: data.name,
              uuid: hasDevice.uuid,
              subdevices: data.subdevices
            }
            const subsMap = {}
            newDevice.subdevices.forEach(sub => {
              subsMap[sub.address] = sub.name
            })
            newDevice.subdevices = subsMap
            await device.delete()
            await DeviceSearchModel.saveFoundDevice(newDevice)
          }
        }
      }
      return
    }

    // Update current status
    if (event.type === 'STATUS' && currentSearch !== null) {
      if (event.if1) {
        currentSearch.if1_status = event.if1.status
        currentSearch.if1.progress = event.if1.progress
      }
      if (event.if2) {
        currentSearch.if2_status = event.if2.status
        currentSearch.if2.progress = event.if2.progress
      }
      if (currentSearch.if1_status === 'STOPPED' && currentSearch.if2_status === 'STOPPED') {
        clearTimeout(currentSearch.timer)
        currentSearch = null
      }
    }
  } catch (err) {
    log.error(`Error handling event message: ${err.message}`)
  }
})

// Sanely close MQTT connection on exit
process.on('SkdClose', () => {
  client.end()
})

/**
 * Get last or current search results
 */
router.get('/', (_req, res) => {
  DeviceSearchModel.readFoundDevices()
    .then(devices => {
      res.status(200).json(devices.map(device => device.json()))
    })
    .catch(err => {
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Get device search operation status
 */
router.get('/status', (_req, res) => {
  log.debug(`Getting device search status`)

  client.publish(cmdTopic, JSON.stringify({ type: 'STATUS' }), { qos: 2 })

  if (currentSearch) {
    res.status(200).json({ status: 'STARTED', if1: currentSearch.if1, if2: currentSearch.if2 })
  } else {
    res.status(200).json({ status: 'STOPPED' })
  }
})

function checkInterface(lineInterface) {
  if (!lineInterface) {
    return true
  }

  return ((lineInterface.start_addr || lineInterface.start_addr === 0) &&
    Number.parseInt(lineInterface.stop_addr, 10) >= Number.parseInt(lineInterface.start_addr, 10))
}

/**
 * Execute device search command
 */
router.post('/', (req, res) => {
  log.info(`Got device search command ${req.body.command}`)

  if (req.body.command === 'STOP') {
    client.publish(cmdTopic, JSON.stringify({ type: req.body.command }), { qos: 2 })
    res.status(200).json({ success: true, message: 'OK' })
    return
  }

  if ((req.body.if1 && !checkInterface(req.body.if1)) || (req.body.if2 && !checkInterface(req.body.if2))) {
    const message = `Start address can't be bigger than stop address`
    log.error(`Error executing command: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  if (currentSearch !== null) {
    res.status(200).json({ success: true, message: 'OK' })
    return
  }

  if (!req.body.if1 && !req.body.if2) {
    req.body.if1 = req.body.if2 = { start_addr: 1, stop_addr: 126 }
  }

  const ts = Date.now()
  currentSearch = {
    timestamp: ts,
    if1: req.body.if1 ? { progress: 0, ...req.body.if1 } : undefined,
    if2: req.body.if2 ? { progress: 0, ...req.body.if2 } : undefined,
    if1_status: req.body.if1 ? 'STARTED' : 'STOPPED',
    if2_status: req.body.if2 ? 'STARTED' : 'STOPPED',
    timer: null
  }

  const startSearch = () => {
    if (!currentSearch) {
      return
    }

    // Setup search timeout
    currentSearch.timer = setTimeout(() => {
      currentSearch = null
    }, SEARCH_TIMEOUT)

    const command = {
      type: req.body.command,
      if1: req.body.if1,
      if2: req.body.if2,
    }
    client.publish(cmdTopic, JSON.stringify(command), { qos: 2 })

    res.status(200).json({ success: true, message: 'OK' })
  }

  DeviceSearchModel.clearSearch(ts)
    .then(() => {
      startSearch()
    })
    .catch(err => {
      log.error(`Error clearing old search results: ${err.message}`)
      startSearch()
    })
    .catch(err => {
      log.error(`Unexpected error at search start: ${err.message}`)
    })
})

/**
 * Save device from search results to main db
 */
router.post('/save', (req, res) => {
  if (!validator.isUUID(req.body.uuid)) {
    const message = `${req.body.uuid} is not a valid UUID`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }

  const address = req.body.address
  log.info(`Saving new device to system: ${address} as ${req.body.uuid}`)

  if (req.body.subdevices) {
    const subsMap = {}
    req.body.subdevices.forEach(sub => {
      subsMap[sub.address] = sub.name
    })
    req.body.subdevices = subsMap
  } else {
    req.body.subdevices = {}
  }
  DeviceSearchModel.saveFoundDevice(req.body)
    .then(() => {
      // Send backend notification to reload controlled devices
      configurator.sendRequest({ type: 'RELOAD HAL DEVICE LIST' })
      log.info(`Successfully saved device ${address} as ${req.body.uuid}`)
      // Send audit event
      EventSender.sendEvent({
        reason: EventSender.EVENT_TYPE_CREATE,
        object_type: DeviceModel.TYPE,
        object_id: req.body.uuid,
        object_name: `устройство #${config.serial}:${address}`,
        author_id: req.user.login,
        author_name: req.user.login
      })
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error saving device ${address}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

module.exports = router
