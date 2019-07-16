const router = require('express').Router()
const intel = require('intel')
const fs = require('fs')
const path = require('path')
const mqtt = require('mqtt')
const config = require('config')
const Busboy = require('busboy')

const log = intel.getLogger('REST.API.FIRMWARE_UPDATE')
const updateFilePath = path.join(process.cwd(), './firmware.update')
const cmdTopic = '/' + config.serial + config.firmware_update_cmd
const eventsTopic = '/' + config.serial + config.firmware_update_events
let status = 'STOPPED'
const info = { propgress: 0, stage: '' }
let downloadingFile = false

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
      info.error_status = event.error_status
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
  if (!downloadingFile) { client.publish(cmdTopic, JSON.stringify({ type: 'STATUS' }), { qos: 2 }) }

  const ret = { status }
  if (status === 'STARTED' || info.error_status) {
    ret.progress = info.progress
    ret.stage = info.stage
    ret.error_status = info.error_status
  }
  res.status(200).json(ret)
})

/**
 * Start firmware update
 */
router.post('/', (req, res) => {
  log.info(`Received request for firmware udpate`)
  if (status === 'STARTED') {
    log.warning(`Firmware update is already in progress, skipping new request`)
    res.status(409).json({ success: false, message: 'Firmware update already started' })
    return
  } else {
    status = 'STARTED'
    info.progress = 0; info.stage = 0; delete info.error_status
    downloadingFile = true

    const busboy = new Busboy({ headers: req.headers, limits: { fileSize: 1*1024*1024*1024 } })
    let foundUpdateFile = false
    let ok = true
    let fileSize = 0
    let loaded = 0

    busboy.on('error', err => {
      ok = false
      const message = `Error loading update file: ${err.message}`
      log.error(message)
      res.status(500).json({ success: false, message: err.message })
      status = 'STOPPED'
      downloadingFile = false
    })

    busboy.on('field', (fieldname, value) => {
      if (fieldname === 'update_file_size') {
        log.debug(`Update file size: ${value}`)
        fileSize = parseInt(value, 10)
        if (isNaN(fileSize)) { fileSize = 0 }
      }
    })

    busboy.on('file', (fieldname, file) => {
      foundUpdateFile = true
      log.debug(`Loading update file "${fieldname}"`)
      info.progress = 1
      info.stage = 'Загружено 0% файла обновления'

      // Disk file stream
      const diskStream = fs.createWriteStream(updateFilePath)
      diskStream.on('error', err => {
        ok = false
        const message = `Error writing update file on disk: ${err.message}`
        log.error(message)
        res.status(500).json({ success: false, message: err.message })
        status = 'STOPPED'
        downloadingFile = false
      })

      file.on('data', data => {
        loaded += data.length
        if (fileSize) {
          info.stage = `Загружено ${Math.floor(100*loaded/fileSize)}% файла обновления`
        }
      })

      file.on('end', () => {
        log.debug(`Finished downloading update file`)
      })

      file.on('error', err => {
        ok = false
        const message = `Error loading update file: ${err.message}`
        log.error(message)
        res.status(500).json({ success: false, message: err.message })
        status = 'STOPPED'
        downloadingFile = false
      })

      busboy.on('finish', () => {
        if (!foundUpdateFile) {
          ok = false
          const message = `No update file specified`
          log.error(message)
          res.status(400).json({ success: false, message: err.message })
          status = 'STOPPED'
          downloadingFile = false
        }
      })

      diskStream.on('finish', () => {
        log.debug('Finished saving update file')
        if (ok) {
          info.progress = 2
          client.publish(cmdTopic, JSON.stringify({ type: 'START', update_file_path: updateFilePath }), { qos: 2 })
          log.info(`Firmware update successfully started`)
          res.status(200).json({ success: true, message: 'OK' })
          status = 'STOPPED'
          downloadingFile = false
        }
      })

      file.pipe(diskStream)
    })
    req.pipe(busboy)
  }
})

module.exports = router
