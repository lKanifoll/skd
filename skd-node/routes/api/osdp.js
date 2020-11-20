const router = require('express').Router()
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const path = require('path')
const { v1: genUuid } = require('uuid')
const configurator = require(path.join(__dirname, '../../util/configurator'))
const mqtt = require('mqtt')

const log = intel.getLogger('REST.API.RS_485')
const db = redis.createClient(config.redis_private)
db.on('error', err => log.critical(`Redis error: ${err}`))

process.on('SkdClose', () => {
  db.quit()
})

/**
 * Get OSDP configuration
 */
router.get('/config', (_req, res) => {
  db.hgetall('osdp-config', (err, config) => {
    if (err) {
      const message = `Error reading params from db: ${err}`
      log.error(message)
      res.status(500).json({ success: false, message: message })
      return
    }

    if (!config) {
      log.error(`No osdp config found in db!`)
      res.status(500).json({ success: false, message: 'Configuration is not present in data base' })
      return
    }

    Object.keys(config).forEach(key => {
      const value = Number.parseInt(config[key], 10)
      if (Number.isNaN(value)) {
        const message = `Bad config value from db: ${config[key]} can't be parsed to integer`
        log.error(message)
        return res.status(500).json({ success: false, message: message })
      }
      config[key] = value
    })
    res.status(200).json(config)
  })
})

/**
 * Set OSDP configuration
 */
router.post('/config', (req, res) => {
  log.info(`Setting OSDP configuration: ${JSON.stringify(req.body)}`)
  const id = genUuid()

  const timer = setTimeout(() => {
    log.error(`Error setting OSDP configuration: Timeout expired`)
    configurator.removeHandler(id)
    res.status(500).json({ success: false, message: 'Internal opertation timeout expired' })
  }, 10000)

  configurator.addHandler(id, reply => {
    clearTimeout(timer)
    if (reply.success) {
      log.info(`New OSDP configuration has been successfully set`)
      res.status(200).json({ success: true, message: 'OK' })
    } else {
      log.error(`Error setting OSDP configuration: ${reply.message}`)
      res.status(500).json({ success: false, message: reply.message })
    }

    configurator.removeHandler(id)
  })

  const request = req.body
  req.body.req_id = id,
  req.body.type = 'OSDP'

  configurator.sendRequest(request)
})

router.get('/stats', (_req, res) => {
  const client = mqtt.connect(config.mqtt_server)
  client.on('connect', () => {
    log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
    client.publish('/' + config.serial + config.hardware_commands_topic, JSON.stringify({ type: 'GET HAL DEVICE STATISTICS' }), { qos: 2 }, () => client.end())
  })

  db.hgetall('osdp-stats', (err, stats) => {
    if (err) { return res.status(500).json({ success: false, message: `DB error: ${err}` }) }
    res.status(200).json(stats ? Object.keys(stats).map(key => {
      const data = JSON.parse(stats[key])
      data.device_addr = key
      return data
    }): [])
  })
})

router.delete('/stats', (_req, res) => {
  const client = mqtt.connect(config.mqtt_server)
  client.on('connect', () => {
    log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
    client.publish('/' + config.serial + config.hardware_commands_topic, JSON.stringify({ type: 'CLEAR HAL DEVICE STATISTICS' }), { qos: 2 }, () => client.end())
  })

  db.del('osdp-stats', err => {
    if (err) { return res.status(500).json({ success: false, message: `DB error: ${err.message}` }) }
    res.status(200).json({ success: true, message: 'OK' })
  })
})

module.exports = router
