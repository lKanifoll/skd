const router = require('express').Router()
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')
const path = require('path')
const dbManager = require(path.join(__dirname, '../../util/redis-manager'))

const log = intel.getLogger('REST.API.REQUEST_ACCESS')
const client = mqtt.connect(config.mqtt_server)
const db = dbManager.createConnection(config.redis_main, log)

client.on('connect', () => log.info(`Successfully connected to MQTT server`))
process.on('SkdClose', () => client.end())

router.post('/', (req, res) => {
  req.body.user_uuid = req.body.user_uuid.toLowerCase()
  req.body.access_point_uuid = req.body.access_point_uuid.toLowerCase()

  // Check user and access point for existence
  db.exists('access_point:' + req.body.access_point_uuid, 'staff:' + req.body.user_uuid, (err, result) => {
    if (err) { return res.status(500).json({ success: false, message: 'Error checking user and access point: ' + err.message }) }

    if (result < 2) { return res.status(404).json({ success: false, message: 'User or access point does not exist' }) }

    client.publish(config.api_access_topic, JSON.stringify({ type: 'API REQUEST', ...req.body, from_ip: req.ip }), { qos: 2 })
    res.status(200).json({ success: true, message: 'OK' })
  })
})

module.exports = router
