const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const mqtt = require('mqtt')
const config = require('config')
const SwaggerGenerator = require(path.join(__dirname, '../../util/swagger-generator'))

function sendTestFlashCommand() {
  const client = mqtt.connect(config.mqtt_server)
  client.on('connect', () => {
    client.publish('/' + config.serial + config.hardware_commands_topic, JSON.stringify({ type: 'TEST FLASH' }), { qos: 2 }, () => {
      client.end()
    })
  })
}

router.post('/:command', (req, res) => {
  const log = intel.getLogger('REST.API.COMMANDS.POST')

  log.info(`Got command ${JSON.stringify(req.params.command)}`)
  res.status(200).json({ success: false, message: 'OK' })

  if (req.params.command === 'APPLY STAFF PROPERTIES') {
    SwaggerGenerator.generateStaff()
      .then(() => {
        log.info('Emitting close')
        process.emit('CloseSkd')
      })
      .catch(err => {
        log.error(`Error generating staff: ${err.message}`)
      })
  } else if (req.params.command === 'TEST_FLASH') {
    sendTestFlashCommand()
  }
})

module.exports = router
