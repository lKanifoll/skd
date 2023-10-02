const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const mqtt = require('mqtt')
const config = require('config')
const SwaggerGenerator = require(path.join(__dirname, '../../util/swagger-generator'))

function sendTestFlashCommand(serial) {
  const client = mqtt.connect(config.mqtt_server)
  client.on('connect', () => {
    const topic = `/${serial || config.serial}${config.hardware_commands_topic}`
    client.publish(topic, JSON.stringify({ type: 'TEST FLASH' }), { qos: 2 }, () => {
      client.end()
    })
  })
}

function sendClearConfigCommand() {
  const client = mqtt.connect(config.mqtt_server)
  client.on('connect', () => {
    client.publish('/' + config.serial + config.hardware_commands_topic, JSON.stringify({ type: 'CLEAR CONFIG' }), { qos: 2 }, () => {
      client.end()
    })
  })
}

function sendRebootCommand() {
  const client = mqtt.connect(config.mqtt_server)
  client.on('connect', () => {
    client.publish('/' + config.serial + config.hardware_commands_topic, JSON.stringify({ type: 'REBOOT' }), { qos: 2 }, () => {
      client.end()
    })
  })
}

router.post('/:command', (req, res) => {
  const log = intel.getLogger('REST.API.COMMANDS.POST')

  log.info(`Got command ${JSON.stringify(req.params.command)}`)

  switch (req.params.command) {
    case 'APPLY_STAFF_PROPERTIES':
      SwaggerGenerator.generateStaff()
        .then(() => {
          process.emit('StaffPropsChanged')
          res.status(200).json({ success: true, message: 'OK' })
        })
        .catch(err => {
          res.status(500).json({ success: false, message: err.message })
          log.error(`Error generating staff: ${err.message}`)
        })
      return
    case 'TEST_FLASH':
      sendTestFlashCommand(req.query.serial)
      break
    case 'REBOOT':
      sendRebootCommand()
      break
    case 'CLEAR_CONFIG':
      sendClearConfigCommand()
      break
    case 'RESTART_REST_API':
      res.status(200).json({ success: true, message: 'OK' })
      process.emit('CloseSkd')
      return
    default: res.status(400).json({ success: false, message: `Unknown command: ${req.params.command}` }); return
  }

  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router
