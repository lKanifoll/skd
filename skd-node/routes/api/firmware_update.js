const router = require('express').Router()
const intel = require('intel')
const fs = require('fs')
const path = require('path')
const mqtt = require('mqtt')
const config = require('config')
const Busboy = require('busboy')
const Notifier = require(path.join(__dirname, '../../util/notifier'))
const localized = require(path.join(__dirname, '../../util/localization' ))

const FILE_DOWNLOAD_TIMEOUT = 60000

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
    if (err) { log.error(`Error subscribing to cmd topic ${cmdTopic}: ${err}`) }
  })
})

client.on('message', (_topic, message) => {
  try {
    const event = JSON.parse(message)
    if (event.type === 'STATUS') {
      if (status !== event.status && event.status === 'STOPPED' && !info.error_status) {
        Notifier.notify(Notifier.INFO, localized.firmwareUpdateSuccesfully, Notifier.SERVICE, localized.firmwareUpdateApiService)
      }

      status = event.status
      info.progress = event.progress
      info.stage = event.stage
      info.error_status = event.error_status
    }
  } catch (err) {
    log.error(`Error parsing firmware event "${message}": ${err.message}`)
  }
})

process.on('SkdClose', () => client.end())

function onDownloadError(res, message, status = 500) {
  log.error(message)
  res.status(status).json({ success: false, message: message })
  status = 'STOPPED'
  downloadingFile = false
  info.stage = localized.firmwareUpdateDownload
  info.error_status = localized.firmwareUpdateFailed
  Notifier.notify(Notifier.ALERT, info.error_status, Notifier.SERVICE, localized.firmwareUpdateApiService, Notifier.ERR_FIRMWARE_UPDATE)
}

/**
 * Get firmware update status
 */
router.get('/', (_req, res) => {
  if (!downloadingFile) { client.publish(cmdTopic, JSON.stringify({ type: 'STATUS' }), { qos: 2 }) }

  const ret = { status }
  ret.progress = info.progress
  ret.stage = info.stage
  ret.error_status = info.error_status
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
    Notifier.notify(Notifier.INFO, localized.firmwareUpdateSuccesfully, Notifier.SERVICE, localized.firmwareUpdateApiService)
    status = 'STARTED'
    info.progress = 0; info.stage = 0; delete info.error_status
    downloadingFile = true

    let busboy = null
    try {
      busboy = new Busboy({ headers: req.headers, limits: { fileSize: 1*1024*1024*1024 } })
    } catch (err) {
      const message = `Error starting downloading update file: ${err.message}`
      onDownloadError(res, message)
    }

    let foundUpdateFile = false
    let ok = true
    let fileSize = 0
    let loaded = 0

    busboy.on('error', err => {
      ok = false
      const message = `Error loading update file: ${err.message}`
      onDownloadError(res, message)
    })

    busboy.on('field', (fieldname, value) => {
      if (fieldname === 'update_file_size') {
        log.debug(`Update file size: ${value}`)
        fileSize = Number.parseInt(value, 10)
        if (isNaN(fileSize)) { fileSize = 0 }
      }
    })

    busboy.on('file', (fieldname, file) => {
      foundUpdateFile = true
      log.debug(`Loading update file "${fieldname}"`)
      info.progress = 1
      info.stage = localized.firmwareUpdateProgressDownload.replace('#####', 0)

      // Disk file stream
      const diskStream = fs.createWriteStream(updateFilePath)

      // File stream no data timeout
      const onTimeout = () => {
        ok = false
        file.unpipe(diskStream)
        diskStream.end()
        const message = `File downloading timeout expired`
        onDownloadError(res, message)
      }
      let fileTimer = setTimeout(onTimeout, FILE_DOWNLOAD_TIMEOUT)

      diskStream.on('error', err => {
        ok = false
        const message = `Error writing update file on disk: ${err.message}`
        clearTimeout(fileTimer)
        onDownloadError(res, message)
      })

      file.on('data', data => {
        loaded += data.length
        if (fileSize) {
          info.stage = localized.firmwareUpdateProgressDownload.replace('#####', Math.floor(100*loaded/fileSize))
        }
        clearTimeout(fileTimer)
        fileTimer = setTimeout(onTimeout, FILE_DOWNLOAD_TIMEOUT)
      })

      file.on('end', () => {
        clearTimeout(fileTimer)
        if (ok) { log.debug(`Finished downloading update file`) }
      })

      file.on('error', err => {
        ok = false
        const message = `Error loading update file: ${err.message}`
        clearTimeout(fileTimer)
        onDownloadError(res, message)
      })

      busboy.on('finish', () => {
        if (!foundUpdateFile) {
          ok = false
          const message = `No update file specified`
          onDownloadError(res, message, 400)
        }
        clearTimeout(fileTimer)
      })

      diskStream.on('finish', () => {
        log.debug('Finished saving update file')
        if (ok) {
          info.progress = 2
          client.publish(cmdTopic, JSON.stringify({ type: 'START', update_file_path: updateFilePath }), { qos: 2 })
          log.info(`Firmware update successfully started`)
          res.status(200).json({ success: true, message: 'OK' })
          downloadingFile = false
        } else {
          status = 'STOPPED'
        }
      })

      file.pipe(diskStream)
    })
    req.pipe(busboy)
  }
})

module.exports = router
