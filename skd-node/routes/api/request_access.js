const router = require('express').Router()
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')

const log = intel.getLogger('REST.API.REQUEST_ACCESS')
const client = mqtt.connect(config.mqtt_server)

client.on('connect', () => log.info(`Successfully connected to MQTT server`))
process.on('SkdClose', () => client.end())

router.post('/', (req, res) => {
  client.publish(config.api_access_topic, JSON.stringify({ type: 'API REQUEST', ...req.body }), { qos: 2 })

  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router
