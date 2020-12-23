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

let status = 'STOPPED'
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

    if ('device_addr' in event) {
      if (status !== 'STOPPED') {
        devicesStats[event.device_addr] = {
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
    status, devices: Object.keys(devicesStats).map(addr => {
      const stat = devicesStats[addr]
      const ret = {
        device_addr: addr,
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

  if (!req.body.devices) {
    log.error(`Error starting update: no devices specified`)
    return res.status(400).json({ success: false, message: '"devices" parameter not set' })
  }

  let devices
  try {
    if (req.body.devices) {
      devices = JSON.parse(req.body.devices)
    }
    // if (!Array.isArray(devices) || devices.length === 0) {
    //   return res.status(400).json({ success: false, message: '"devices" array is not valid or empty' })
    // }
  } catch (err) {
    return res.status(400).json({ success: false, message: '"devices" parameters is not a valid JSON array' })
  }

  log.info(`Starting biometry devices data base "${req.body.devices}" update`)
  status = 'STARTED'
  Notifier.notify(Notifier.INFO, `Начато обновление баз данных биометрических устройств: ${req.body.devices}`, Notifier.SERVICE, 'REST API сервис')

  // if (devices && devices.length > 0) {
  //   devices.forEach(address => {
  //     const stat = devicesStats[address]
  //     if (stat) {
  //       stat.progress = 0
  //       stat.stage = 'Загрузка обновления'
  //       stat.status = 'STARTED'
  //       delete stat.error_status
  //     }
  //   })
  // }

  try {
    const message = {
      type: 'START'
    }
    if (devices && devices.length > 0) {
      message.devices = devices
    }
    client.publish(cmdTopic, JSON.stringify(message), { qos: 2 })
  } catch (err) {
    const message = `Error sending update START command: ${err.message}`
    log.error(message)
    return res.status(500).json({ success: false, message })
  }

  res.status(200).json({ success: true, message: 'OK' })
})

process.on('SkdClose', () => client.end())

module.exports = router