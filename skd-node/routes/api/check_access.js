const router = require('express').Router()
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')
const log = intel.getLogger('REST.API.CHECK_ACCESS')
const RESPONSE_TIMEOUT = 10 * 1000

router.post('/', (req, res) => {
  const timerID = setTimeout(() => {
    clearTimeout(timerID)
    res.status(500).json({ success: false, message: 'Server not responding', access: false })
  }, RESPONSE_TIMEOUT)

  const client = mqtt.connect(config.mqtt_server)

  client.on('connect',
    () => client.subscribe('/' + config.serial + '/check_access/response', err => {
      if (!err) {
        client.publish(
          '/' + config.serial + '/check_access/request', JSON.stringify({
            access_point_uuid: req.body.access_point_uuid,
            user_uuid: req.body.user_uuid,
            from_side: req.body.from_side,
            privilege: req.body.privilege
          }), { qos: 2 }, err => {
            if (err) {
              log.error(`Check access connect error: ${err}`)
              clearTimeout(timerID)
              res.status(500).json({ success: false, message: 'Server not responding', access: false })
              client.end()
            }
          }
        )
      } else {
        log.error(`Check access connect error: ${err}`)
        clearTimeout(timerID)
        res.status(500).json({ success: false, message: 'Server not responding', access: false })
        client.end()
      }
    })
  )

  client.on('message', (topic, message) => {
    const mes = JSON.parse(message.toString())
    clearTimeout(timerID)
    res.status(200).json({ success: true, message: 'OK', access : mes.access })
    client.end()
  })
})

module.exports = router
