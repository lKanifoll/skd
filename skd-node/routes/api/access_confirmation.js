const router = require('express').Router()
const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')
const validator = require('validator')

const RES_TOPIC = '/' + config.serial + config.ext_hook_res_topic

const log = intel.getLogger('REST.ACCESS_CONFIRM')

const client = mqtt.connect(config.mqtt_server)
client.on('error', err => log.error(`MQTT error: ${err.message}`))

process.on('SkdClose', () => client.end())

router.post('/', (req, res) => {
  req.body.request_uuid = req.body.request_uuid.toLowerCase()
  if (!validator.isUUID(req.body.request_uuid)) { return res.status(400).json({ success: false, message: 'Invalid request UUID' }) }

  client.publish(RES_TOPIC, JSON.stringify(req.body))
  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router
