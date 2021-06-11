const router = require('express').Router()
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')
const path = require('path')
const Notifier = require(path.join(__dirname, '../../util/notifier'))

const log = intel.getLogger('REST.API.BIOMETRY_UPDATE')
const client = mqtt.connect(config.mqtt_server)
// const cmdTopic = '/' + config.serial + config.biometry_update_cmd
// const eventsTopic = '/' + config.serial + config.biometry_update_events
const sseEmitter = require(path.join(__dirname, '../../util/sse-emitter'))
const BiometryModel = require(path.join(__dirname, '../../nosql/biometry'))
const remoteJobsCtl = require(path.join(__dirname, '../../util/jobs/remote-jobs-ctl'))

let status = 'STOPPED'
let devicesStats = {}
// let timeoutTimer = null

function stopUpdate(errorStatus) {
  status = 'STOPPED'
  sseEmitter.sendMessage('biometry_update', JSON.stringify({
    status,
    devices: Object.keys(devicesStats).map(uuid => {
      const stat = devicesStats[uuid]
      stat.status = 'STOPPED'
      if (errorStatus) { stat.error_status = errorStatus }
      const ret = { ...stat, device_uuid: uuid }
      return ret
    })
  }))
}

// function setupUpdateTimeout() {
//   clearTimeout(timeoutTimer)
//   timeoutTimer = setTimeout(() => {
//     log.error('No biometry update status update for more than 20 seconds, aborting')
//     stopUpdate('Вышел таймаут ответа биометрического устроства')
//     Notifier.notify(Notifier.ALERT, `Не удалось выполнить обновление баз биометрических утсройств`, Notifier.SERVICE, 'REST API сервис')
//   }, 20000)
// }

// client.on('error', err => log.error(`MQTT error: ${err}`))

// client.on('connect', () => {
//   log.info('Successfully connected to MQTT server')
//   client.subscribe(eventsTopic, err => {
//     if (err) { return log.error(`Error subscribing to "${eventsTopic}" topic: ${err}`) }
//     log.info('Successfully subscribed to events topic')
//   })
// })

// client.on('message', (_topic, message) => {
//   try {
//     const event = JSON.parse(message)
//     if (event.type !== 'STATUS') {
//       log.info(`Unexpected event biometry update event type: ${event.type}`)
//       return
//     }

//     setupUpdateTimeout()

//     if ('device_uuid' in event) {
//       if (status !== 'STOPPED') {
//         devicesStats[event.device_uuid] = {
//           status: event.status,
//           progress: event.progress,
//           stage: event.stage,
//           error_status: event.error_status
//         }

//         if (event.error_status) { devicesStats[event.device_uuid].error_status = event.error_status }

//         if (event.status === 'STOPPED') {
//           if (Object.keys(devicesStats).every(uuid => devicesStats[uuid].status === 'STOPPED')) {
//             Notifier.notify(Notifier.INFO, `Обновление баз биометрических устройств завершено`, Notifier.SERVICE, 'REST API сервис')
//             log.debug(`Biometry update stopped`)
//             status = 'STOPPED'
//           }
//         }
//       }

//       sseEmitter.sendMessage('biometry_update', JSON.stringify({
//         status, devices: Object.keys(devicesStats).map(uuid => {
//           const stat = devicesStats[uuid]
//           return { ...stat, device_uuid: uuid }
//         })
//       }))
//     } else {
//       if (event.status === 'STOPPED') {
//         stopUpdate()
//       }
//     }
//   } catch (err) {
//     log.error(`Error handling MQTT message: ${err.message}`)
//   }
// })

/**
 * Get biometry update status
 */
router.get('/', (_req, res) => {
  // client.publish(cmdTopic, JSON.stringify({ type: 'STATUS' }), { qos: 2 })
  res.status(200).json({
    status, devices: Object.keys(devicesStats).map(uuid => {
      const stat = devicesStats[uuid]
      const ret = { ...stat, device_uuid: uuid }

      return ret
    })
  })
})

/**
 * Start biometry device update
 */
router.post('/', async (_req, res) => {
  if (status !== 'STOPPED') {
    log.warning(`Biometry update is already in progress`)
    res.status(409).json({ success: false, message: 'Update is already in progress' })
    return
  }

  try {
    const controllers = await BiometryModel.getBiometryControllers()

    if (!controllers.length) {
      log.warn('No appropriate biometry devices to udpate')
      res.status(400).json({ success: false, message: 'No appropriate biometry devices found' })
      return
    }

    log.info('Starting biometry devices data base update')
    status = 'STARTED'
    devicesStats = {}

    const jobId = remoteJobsCtl.executeRemoteJob(remoteJobsCtl.BIOMETRY_UPDATE_TYPE, {}, controllers, 20)
    remoteJobsCtl.on('jobFinished', (id, completeStatus) => {
      if (jobId !== id) { return }

      log.info(`Remote job finished with progress ${completeStatus.proress}`)

      const ctls = Object.keys(completeStatus)
      for (ctl of ctls) {
        const devStats = completeStatus[ctl].details
        Object.keys(devStats).forEach(dev => devicesStats[dev] = devStats[dev])
      }

      stopUpdate()
    })

    remoteJobsCtl.on('jobStatusChanged', (id, status) => {
      if (jobId !== id) { return }

      devicesStats = { devicesStats, ...status.details }
    })

    res.status(200).json({ success: true, message: 'OK' })
  } catch (err)  {
    log.error(`Error updating biometry devices list`)
    res.status(err.status || 500).json({ success: false, message: err.message })
  }

  // try {
  //   Object.keys(devicesStats).forEach(uuid => delete devicesStats[uuid].error_status)

  //   const message = {
  //     type: 'START'
  //   }

  //   client.publish(cmdTopic, JSON.stringify(message), { qos: 2 })
  //   Notifier.notify(Notifier.INFO, `Начато обновление баз данных биометрических устройств`, Notifier.SERVICE, 'REST API сервис')

  //   setupUpdateTimeout()
  // } catch (err) {
  //   const message = `Error sending update START command: ${err.message}`
  //   log.error(message)
  //   return res.status(500).json({ success: false, message })
  // }
})

process.on('SkdClose', () => client.end())

module.exports = router