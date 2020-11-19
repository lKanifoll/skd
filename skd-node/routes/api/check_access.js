const router = require('express').Router()
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')
const log = intel.getLogger('REST.API.CHECK_ACCESS')
const genUuid = require('uuid/v1')
const RESPONSE_TIMEOUT = 1.5 * 1000

router.post('/', (req, res) => {
  const client = mqtt.connect(config.mqtt_server)
  const uuid = genUuid()

  const timerID = setTimeout(() => {
    clearTimeout(timerID)
    res.status(500).json({ success: false, message: 'Server not responding', access: false })
    client.end()
  }, RESPONSE_TIMEOUT)

  client.on('connect',
    () => client.subscribe('/' + config.serial + '/check_access/response', err => {
      if (!err) {
        client.publish(
          '/' + config.serial + '/check_access/request', JSON.stringify({
            event_uuid: uuid,
            access_point_uuid: req.body.access_point_uuid,
            user_uuid: req.body.user_uuid,
            from_side: req.body.from_side,
            privilege: req.body.privilege
          }), { qos: 2 }, err => {
            if (err) {
              log.error(`Check access publish error: ${err}`)
              clearTimeout(timerID)
              res.status(500).json({ success: false, message: 'Check access publish error', access: false })
              client.end()
            }
          }
        )
      } else {
        log.error(`Check access subscribe error: ${err}`)
        clearTimeout(timerID)
        res.status(500).json({ success: false, message: 'Check access subscribe error', access: false })
        client.end()
      }
    })
  )

  client.on('message', (topic, message) => {
    const mes = JSON.parse(message.toString())
    if (mes.event_uuid === uuid) {
      delete mes.event_uuid
      clearTimeout(timerID)
      res.status(200).json({success: true, message: 'OK', ...mes})
      client.end()
    }
  })
})

module.exports = router
