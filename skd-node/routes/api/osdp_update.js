const router = require('express').Router()
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')

const log = intel.getLogger('REST.API.OSDP_UPDATE')
const client = mqtt.connect(config.mqtt_server)
const cmdTopic = '/' + config.serial + config.osdp_update_cmd
const eventsTopic = '/' + config.serial + config.osdp_update_events

client.on('error', err => log.error(`MQTT error: ${err}`))

client.on('connect', () => {
  log.info('Successfully connected to MQTT server')
  client.subscribe(eventsTopic, err => {
    if (err) { return log.error(`Error subscribing to "${eventsTopic}" topic: ${err}`) }
    log.info('Successfully subscribed to events topic')
  })
})

const status = 'STOPPED'

router.post('/', (req, res) => {
  if (status !== 'STOPPED') {
    log.warning(`OSDP update is already in progress`)
    res.status(409).json({ success: false, message: 'Update is already in progress' })
    return
  }

  res.status(200).json({ success: true, message: 'OK' })
})
