const router = require('express').Router()
const intel = require('intel')
const fs = require('fs')
const path = require('path')
const mqtt = require('mqtt')
const config = require('config')

const log = intel.getLogger('REST.API.FIRMWARE_UPDATE')
const updateFilePath = path.join(process.cwd(), './firmware.update')
const cmdTopic = '/' + config.serial + config.firmware_update_cmd
const eventsTopic = '/' + config.serial + config.firmware_update_events
let status = 'STOPPED'
const info = { propgress: 0, stage: '' }

// Configure MQTT client
const client = mqtt.connect(config.mqtt_server)
client.on('error', err => log.error(`MQTT error: ${err}`))
client.on('connect', () => {
  log.info(`Successfully connected to mqtt server ${config.mqtt_server}`)
  client.subscribe(eventsTopic, err => {
    if (err) { log.error(`Error subscribe to cmd topic ${cmdTopic}: ${err}`) }
  })
})

client.on('message', (_topic, message) => {
  try {
    const event = JSON.parse(message)
    if (event.type === 'STATUS') {
      status = event.status
      if (status === 'STARTED') {
        info.progress = event.progress
        info.stage = event.stage
      }
    }
  } catch (err) {
    log.error(`Error parsing firmware event "${message}": ${err.message}`)
  }
})

process.on('SkdClose', () => client.end())

/**
 * Get firmware update status
 */
router.get('/', (_req, res) => {
  client.publish(cmdTopic, JSON.stringify({ type: 'STATUS' }), { qos: 2 })
  const ret = { status }
  if (status === 'STARTED') {
    ret.progress = info.progress
    ret.stage = info.stage
  }
  res.status(200).json(ret)
})

/**
 * Start firmware update
 */
router.post('/', (req, res) => {
  log.info(`Received request for firmware udpate, update file size = ${req.body.update_file.length}`)
  if (status === 'STARTED') {
    log.warning(`Firmware update is already in progress, skipping new request`)
    res.status(409).json({ success: false, message: 'Firmware update already started' })
    return
  } else {
    status = 'STARTED'
    info.progress = 0; info.stage = 'Downloading update'
    log.debug(`Writing update file to ${updateFilePath}`)
    fs.writeFile(updateFilePath, Buffer.from(req.body.update_file, 'base64'), err => {
      if (err) {
        status = 'STOPPED'
        const message = `Error writing update file on disk: ${err.message}`
        log.error(message)
        res.status(500).json({ success: false, message })
        return
      }

      client.publish(cmdTopic, JSON.stringify({ type: 'START', update_file_path: updateFilePath }), { qos: 2 })

      log.info(`Firmware update successfully started`)
      res.status(200).json({ success: true, message: 'OK' })
    })
  }
})

module.exports = router
