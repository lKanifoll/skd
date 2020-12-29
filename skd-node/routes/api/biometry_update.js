const router = require('express').Router()
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')
const path = require('path')
const Notifier = require(path.join(__dirname, '../../util/notifier'))

const log = intel.getLogger('REST.API.BIOMETRY_UPDATE')
const client = mqtt.connect(config.mqtt_server)
const cmdTopic = '/' + config.serial + config.biometry_update_cmd
const eventsTopic = '/' + config.serial + config.biometry_update_events
const sseEmitter = require(path.join(__dirname, '../../util/sse-emitter'))

let status = 'STOPPED'
let idInterval
const devicesStats = {}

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
    if (event.type !== 'STATUS') { return }

    if ('device_uuid' in event) {
      if (status !== 'STOPPED') {
        devicesStats[event.device_uuid] = {
          status: event.status,
          progress: event.progress,
          stage: event.stage,
          error_status: event.error_status
        }

        if (event.status === 'STOPPED') {
          if (!Object.keys(devicesStats).some(address => devicesStats[address].status === 'STARTED')) {
            Notifier.notify(Notifier.INFO, `Обновление баз биометрических устройств завершено`, Notifier.SERVICE, 'REST API сервис')
            log.debug(`Biometry update stopped`)
            status = 'STOPPED'
          }
        }
      }
    } else {
      if (event.status === 'STOPPED') {
        clearInterval(idInterval)
        status = 'STOPPED'
      }
    }
  } catch (err) {
    log.error(`Error handling MQTT message: ${err.message}`)
  }
})

/**
 * Get biometry update status
 */
router.get('/', (_req, res) => {
  client.publish(cmdTopic, JSON.stringify({ type: 'STATUS' }), { qos: 2 })
  res.status(200).json({
    status, devices: Object.keys(devicesStats).map(uuid => {
      const stat = devicesStats[uuid]
      const ret = {
        device_uuid: uuid,
        progress: stat.progress,
        stage: stat.stage,
        status: stat.status
      }
      if (stat.error_status) { ret.error_status = stat.error_status }

      return ret
    })
  })
})

/**
 * Start biometry device update
 */
router.post('/', (req, res) => {
  if (status !== 'STOPPED') {
    log.warning(`Biometry update is already in progress`)
    res.status(409).json({ success: false, message: 'Update is already in progress' })
    return
  }

  log.info(`Starting biometry all devices data base update`)
  status = 'STARTED'
  Notifier.notify(Notifier.INFO, `Начато обновление баз данных биометрических устройств`, Notifier.SERVICE, 'REST API сервис')

  try {
    const message = {
      type: 'START'
    }

    client.publish(cmdTopic, JSON.stringify(message), { qos: 2 })
  } catch (err) {
    const message = `Error sending update START command: ${err.message}`
    log.error(message)
    return res.status(500).json({ success: false, message })
  }

  idInterval = setInterval(() => {
    sseEmitter.sendMessage('staff_biometry', JSON.stringify({
      status, devices: Object.keys(devicesStats).map(uuid => {
        const stat = devicesStats[uuid]
        const ret = {
          device_uuid: uuid,
          progress: stat.progress,
          stage: stat.stage,
          status: stat.status
        }
        if (stat.error_status) { ret.error_status = stat.error_status }

        return ret
      })
    }))
  }, 60 * 1000)


  res.status(200).json({ success: true, message: 'OK' })
})

process.on('SkdClose', () => client.end())

module.exports = router