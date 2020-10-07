const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const mqtt = require('mqtt')
const config = require('config')
const SwaggerGenerator = require(path.join(__dirname, '../../util/swagger-generator'))
const Util = require(path.join(__dirname, '../../nosql/util'))
const dbManager = require(path.join(__dirname, '../../util/redis-manager'))

const log = intel.getLogger('REST.COMMANDS')

function sendTestFlashCommand() {
  const client = mqtt.connect(config.mqtt_server)
  client.on('connect', () => {
    client.publish('/' + config.serial + config.hardware_commands_topic, JSON.stringify({ type: 'TEST FLASH' }), { qos: 2 }, () => {
      client.end()
    })
  })
}

function sendClearConfigCommand() {
  const dbContainer = [
    'redis_main',
    // 'redis_config',
    'redis_journal',
    'redis_search',
    'redis_replica_queue',
    'redis_private'
  ]

  for (let i=0; i<dbContainer.length; i++) {
    const db = dbManager.createConnection(config[dbContainer[i]], log)

    const res = Util.scan(db, '0', `*:${config.serial}`, '*', err => {
      if (err) {
        log.error(`Scanning_${i}_0 error ${err}`)
        // reject(new Error(`Error scanning db with '${match}': ${err}`))
      } else {
        log.error(`Scanning_${i}_0 completed!`)
        log.error(res)
        // resolve(found)
      }
    })

    const res2 = Util.scan(db, '0', 'MATCH', '*${config.serial}*', err => {
      if (err) {
        log.error(`Scanning_${i}_1 error ${err}`)
        // reject(new Error(`Error scanning db with '${match}': ${err}`))
      } else {
        log.error(`Scanning_${i}_1 completed!`)
        log.error(res)
        // resolve(found)
      }
    })
  }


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
          log.info('Emitting close')
          res.status(200).json({ success: true, message: 'OK' })
          process.emit('CloseSkd')
        })
        .catch(err => {
          res.status(500).json({ success: false, message: err.message })
          log.error(`Error generating staff: ${err.message}`)
        })
      return
    case 'TEST_FLASH':
      sendTestFlashCommand()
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
