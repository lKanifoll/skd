const router = require('express').Router()
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')
const multer = require('multer')
const path = require('path')

const log = intel.getLogger('REST.API.OSDP_UPDATE')
const client = mqtt.connect(config.mqtt_server)
const cmdTopic = '/' + config.serial + config.osdp_update_cmd
const eventsTopic = '/' + config.serial + config.osdp_update_events

let status = 'STOPPED'
let devicesStats = {}

// Configure multer
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, path.join(process.cwd(), '../'))
  },
  filename: (_req, _file, cb) => {
    cb(null, 'osdp_firmware.update')
  }
})
const upload = multer({ storage })

client.on('error', err => log.error(`MQTT error: ${err}`))

client.on('connect', () => {
  log.info('Successfully connected to MQTT server')
  client.subscribe(eventsTopic, err => {
    if (err) { return log.error(`Error subscribing to "${eventsTopic}" topic: ${err}`) }
    log.info('Successfully subscribed to events topic')
  })
})

client.on('message', (_topic, message) => {
  try {
    const event = JSON.parse(message)
    status = event.status || status
    if ('device_addr' in event) {
      devicesStats[event.device_addr] = { progress: event.progress, stage: event.stage }
    }
    if (status === 'STOPPED') { devicesStats = {} }
  } catch (err) {
    log.error(`Error handling MQTT message: ${err.message}`)
  }
})

process.on('SkdClose', () => client.end())

/**
 * Get OSDP update status
 */
router.get('/', (_req, res) => {
  client.publish(cmdTopic, JSON.stringify({ type: 'STATUS' }), { qos: 2 })
  res.status(200).json({ status, devices: Object.keys(devicesStats).map(addr => {
    const stat = devicesStats[addr]
    return {
      device_addr: addr,
      progress: stat.progress,
      stage: stat.stage
    } })
  })
})

/**
 * Start OSDP device update
 */
router.post('/', upload.single('update_file'), (req, res) => {
  if (status !== 'STOPPED') {
    log.warning(`OSDP update is already in progress`)
    res.status(409).json({ success: false, message: 'Update is already in progress' })
    return
  }

  if (!req.body.devices) {
    log.error(`Error starting update: no devices specified`)
    return res.status(400).json({ success: false, message: '"devices" parameter not set' })
  }

  let devices
  try {
    devices = JSON.parse(req.body.devices)
    if (!Array.isArray(devices) || devices.length === 0) {
      return res.status(400).json({ success: false, message: '"devices" array is not valid or empty' })
    }
  } catch (err) {
    return res.status(400).json({ success: false, message: '"devices" parameters is not a valid JSON array' })
  }

  log.info(`Starting OSDP devices "${req.body.devices}" update`)
  status = 'STARTED'

  try {
    const message = {
      type: 'START',
      update_path: req.file.path,
      devices
    }
    client.publish(cmdTopic, JSON.stringify(message), { qos: 2 })
  } catch (err) {
    const message = `Error sending update START command: ${err.message}`
    log.error(message)
    return res.status(500).json({ success: false, message })
  }

  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router
