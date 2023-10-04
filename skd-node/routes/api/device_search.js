const router = require('express').Router()
const config = require('config')
const intel = require('intel')
const mqtt = require('mqtt')
const validator = require('validator')
const DeviceSearchModel = require('../../nosql/device-search')
const EventSender = require('../../util/event-sender')
const DeviceModel = require('../../nosql/device')
const configurator = require('../../util/configurator')
const { v1: genUuid } = require("uuid")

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

function addAddress(addresses) {
  const sortedAddresses = addresses.sort();

  const line1Devices = sortedAddresses.filter(address => address.startsWith('/1/')).map(address => parseInt(address.split('/')[2]));
  const line2Devices = sortedAddresses.filter(address => address.startsWith('/2/')).map(address => parseInt(address.split('/')[2]));

  const nextLine1Device = Math.max(...line1Devices) + 1;
  const nextLine2Device = Math.max(...line2Devices) + 1;

  // Проверяем, есть ли место на первой линии
  if (line1Devices.length < 30) {
    return '/1/' + nextLine1Device;
  }
  // Если на первой линии нет места, проверяем вторую линию
  else if (line2Devices.length < 30) {
    return '/2/' + nextLine2Device;
  }
  // Если на обеих линиях нет места, выдаем ошибку
  else {
    throw new Error('No space available on either line');
  }
}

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

      // TODO EventSender.sendEvent - после тестирования сделать рефактор по входящим данным пользовател
      EventSender.sendEvent({
        reason: EventSender.EVENT_TYPE_CREATE,
        object_type: DeviceModel.TYPE,
        object_id: req.body.uuid,
        object_name: `устройство #${config.serial}:${address}`,
        author_id: req.user.login,

        object_uuid: req.body.uuid,
        author_role: req.user?.role || '',
        author_login: req.user?.login || '',
        author_name: req.user?.author_full_name || '',
        author_link: req.user?.author_link || '',
        author_image: req.user?.author_image || ''
      })
      res.status(200).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error saving device ${address}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})


router.post('/virtual', async (req, res) => {
  const device = {
    "hw_uuid": genUuid(),
    "controller": config.serial,
    "name": `${config.serial}: виртуальный STR1-AP`,
    "vendor": "Виртуальный RUBEZH, STR1-AP",
    "sw_ver": "0.34.3",
    "vendor_name": "RUBEZH",
    "oui_code": "4256787",
    "model_name": "STR1-AP",
    "address": "/1/1",
    "baudrate": 115200,
    "uuid": genUuid(),
    "serial_num": "0",
    "virtual": 1,
    "subdevices": [
      {
        "type": "reader",
        "name": "READER 1",
        "address": "/reader/0",
        "access_point": ""
      },
      {
        "type": "reader",
        "name": "READER 2",
        "address": "/reader/1",
        "access_point": ""
      },
      {
        "type": "lock",
        "name": "K 1",
        "address": "/output/0",
        "access_point": ""
      },
      {
        "type": "lock",
        "name": "K 2",
        "address": "/output/1",
        "access_point": ""
      },
      {
        "type": "input",
        "name": "SENS 1",
        "address": "/input/0",
        "access_point": ""
      },
      {
        "type": "input",
        "name": "EXIT 1",
        "address": "/input/1",
        "access_point": ""
      },
      {
        "type": "input",
        "name": "DOOR 1",
        "address": "/input/2",
        "access_point": ""
      },
      {
        "type": "input",
        "name": "SENS 2",
        "address": "/input/3",
        "access_point": ""
      },
      {
        "type": "input",
        "name": "EXIT 2",
        "address": "/input/4",
        "access_point": ""
      },
      {
        "type": "input",
        "name": "DOOR 2",
        "address": "/input/5",
        "access_point": ""
      },
      {
        "type": "tamper",
        "name": "Tamper",
        "address": "/tamper",
        "access_point": ""
      },
      {
        "type": "link",
        "name": "Link",
        "address": "/link",
        "access_point": ""
      }
    ],
    "rev_id": "0"
  }
  const addresses = (await DeviceModel.findByController(config.serial)).map(device => device.address)
  if (addresses.includes(device.address)) {
    device.address = addAddress(addresses)
  }
  device.name = `${device.name} ${device.address}`
  try {
    await DeviceSearchModel.addFoundDevice(new Date().getTime(), device)
    res.status(200).json({ success: true, message: 'OK' })
  } catch (err) {
    log.error(`Device create error ${err.message}`)
    res.status(500).json({ success: false, message: err.message })
  }
})

module.exports = router
