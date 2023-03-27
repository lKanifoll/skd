const router = require('express').Router()
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')
const path = require('path')

const log = intel.getLogger('REST.API.BIOMETRY_UPDATE')
const client = mqtt.connect(config.mqtt_server)
const sseEmitter = require(path.join(__dirname, '../../util/sse-emitter'))
const BiometryModel = require(path.join(__dirname, '../../nosql/biometry'))
const remoteJobsCtl = require(path.join(__dirname, '../../util/jobs/remote-jobs-ctl'))
const ZKTecoPushServer = require("../../util/zkteco/zkteco-push-server")
const HikVisionISAPI = require("../../util/hikvision/hikvision-isapi")
let status = 'STOPPED'
let devicesStats = {}
let jobId = ''

function stopUpdate(errorStatus) {
  status = 'STOPPED'
  sseEmitter.sendMessage('biometry_update', JSON.stringify({
    status,
    devices: Object.keys(devicesStats).map(uuid => {
      const stat = devicesStats[uuid]
      if (errorStatus) {
        stat.error_status = errorStatus
      }
      const ret = { ...stat, device_uuid: uuid }
      return ret
    })
  }))
}

/**
 * Get biometry update status
 */
router.get('/', (_req, res) => {
  res.status(200).json({
    status, devices: Object.keys(devicesStats).map(uuid => {
      const stat = devicesStats[uuid]
      const ret = { ...stat, device_uuid: uuid }

      return ret
    })
  })
})

function onUpdateJobStatusChanged(id, completeStatus) {
  if (jobId !== id) {
    return
  }

  Object.keys(completeStatus).forEach(ctl => {
    const stat = completeStatus[ctl].details
    devicesStats = { ...devicesStats, ...stat }
  })

  sseEmitter.sendMessage('biometry_update', JSON.stringify({
    status, devices: Object.keys(devicesStats).map(uuid => {
      const stat = devicesStats[uuid]
      return { ...stat, device_uuid: uuid }
    })
  }))
}

function onUpdateJobFinished(id, completeStatus, progress) {
  if (jobId !== id) {
    return
  }

  log.info(`Remote job finished with progress ${progress}`)

  const ctls = Object.keys(completeStatus)
  for (const ctl of ctls) {
    const stat = completeStatus[ctl]
    const devStats = stat.details
    devicesStats = { ...devicesStats, ...devStats }
  }

  Object.keys(devicesStats).forEach(reader => {
    const stat = devicesStats[reader]
    if (stat.status === 'STARTED') {
      stat.status = 'ERROR'
      stat.error_status = 'Превышен таймаут ожидания ответа считывателя'
    }
  })

  stopUpdate()
  remoteJobsCtl.off('jobFinished', onUpdateJobFinished)
  remoteJobsCtl.off('jobStatusChanged', onUpdateJobStatusChanged)
  jobId = ''
}

/**
 * Start biometry device update
 */
router.post('/', async (_req, res) => {
  if (status !== 'STOPPED') {
    log.warning(`Biometry update is already in progress`)
    res.status(409).json({ success: false, message: 'Обновление уже выполняется' })
    return
  }

  try {
    const controllers = await BiometryModel.getBiometryControllers()
    devicesStats = {}
    if (!controllers.length) {
      log.warn('No appropriate biometry devices to udpate')
      res.status(400).json({ success: false, message: 'Не найдено подходящих биометрических устройств' })
      return
    }

    let readers = await BiometryModel.readAllIds()
    const unserved = await BiometryModel.filterUnServed(readers)
    const devices = await BiometryModel.readList(readers)
    const bioSmartDevices = devices.filter((item) => item.data_.model && item.data_.model.toLowerCase().includes("biosmart"))
    const zDevices = devices.filter((item) => item.data_.model && item.data_.model.toLowerCase().includes("zkteco"))
    const hikDevices = devices.filter((item) => item.data_.model && item.data_.model.toLowerCase().includes("hikvision"))
    status = 'STARTED'
    if (zDevices.length) {
      await ZKTecoPushServer.addAllUsersOnDevices()
      if (zDevices.length === devices.length) {
        status = 'STOPPED'
        return res.status(200).json({ success: true, message: 'OK' })
      }
      const zReaders = zDevices.map((device) => device.json().uuid)
      readers = readers.filter((reader) => !zReaders.includes(reader))
    }
    if (hikDevices.length) {
      await HikVisionISAPI.addAllUsersOnHikDevices()
      if (hikDevices.length === devices.length) {
        status = 'STOPPED'
        return res.status(200).json({ success: true, message: 'OK' })
      }
      const hikReaders = hikDevices.map((device) => device.json().uuid)
      readers = readers.filter((reader) => !hikReaders.includes(reader))
    }

    if (bioSmartDevices.length) {
      readers.forEach(reader => devicesStats[reader] = { status: 'STARTED', progress: 0 })
      unserved.forEach(reader => devicesStats[reader] = { status: 'STOPPED', progress: 100 })
      jobId = remoteJobsCtl.executeRemoteJob(remoteJobsCtl.BIOMETRY_UPDATE_TYPE, {}, controllers, 20)
      remoteJobsCtl.on('jobFinished', onUpdateJobFinished)
      remoteJobsCtl.on('jobStatusChanged', onUpdateJobStatusChanged)
    }
    status = 'STOPPED'
    res.status(200).json({ success: true, message: 'OK' })
  } catch (err) {
    status = 'STOPPED'
    log.error(`Error updating biometry devices list: ${err.message} ${err.stack}`)
    res.status(err.status || 500).json({ success: false, message: err.message })
  }
})

process.on('SkdClose', () => client.end())

module.exports = router