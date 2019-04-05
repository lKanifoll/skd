const router = require('express').Router()
const network = require('network')
const dns = require('dns')
const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')
const genUuid = require('uuid/v1')

const log = intel.getLogger('REST.API.NETWORK')
const setTopic = '/' + config.serial + config.config_set_topic
const replyTopic = '/' + config.serial + config.config_reply_topic

client = mqtt.connect(config.mqtt_server)
client.on('connect', () => {
  log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
  client.subscribe(replyTopic, err => {
    if (err) { log.error(`Error subscribing to topic "${replyTopic}": ${err}`) }
    else { log.info(`Successfully subscribed to config reply topic "${replyTopic}"`) }
  })
})
client.on('error', err => {
  log.error(`MQTT error: ${err}`)
})

// Sanely close MQTT connection
process.on('SkdClose', () => {
  client.end()
})

class ReplyHandler {
  constructor() {
    this.handler_ = () => {}
  }

  setHandler(handler) {
    this.handler_ = handler
  }

  removeHandler() {
    this.handler_ = () => {}
  }

  handleReply(message) {
    this.handler_(message)
  }
}

const replyHandler = new ReplyHandler()
client.on('message', (topic, message) => {
  if (topic === replyTopic) {
    try {
      log.verbose(`Got config reply message: ${message}`)
      replyHandler.handleReply(JSON.parse(message))
    } catch (err) {
      log.error(`Error parsing config reply message ${message}: ${err.message}`)
    }
  }
})

/**
 * Get network configuration
 */
router.get('/', (_req, res) => {
  network.get_active_interface((err, iface) => {
    if (err) { res.status(500).json({ success: false, message: err }); return}
    const servers = dns.getServers()
    const ret = {
      dhcp: true,
      address: iface.ip_address,
      netmask: iface.netmask,
      gateway: iface.gateway_ip,
      mac_address: iface.mac_address,
      dns1: servers[0] || '0.0.0.0',
      dns2: servers[1] || '0.0.0.0',
    }
    res.status(200).json(ret)
  })
})

/**
 * Set network configuration
 */
router.post('/', (req, res) => {
  log.info(`Setting new newtwork configuration: ${JSON.stringify(req.body)}`)
  const id = genUuid()

  const timer = setTimeout(() => {
    log.error(`Error setting new network configuration: Timeout expired`)
    replyHandler.removeHandler()
    res.status(500).json({ success: false, message: 'Internal opertation timeout expired' })
  }, 2000)

  replyHandler.setHandler(reply => {
    if (reply.req_id === id) {
      clearTimeout(timer)
      if (reply.success) {
        log.info(`New network configuration has been successfully set`)
        res.status(200).json({ success: true, message: 'OK' })
      } else {
        log.error(`Error setting network configuration: ${reply.message}`)
        res.status(500).json({ success: false, message: reply.message })
      }

      replyHandler.removeHandler()
    }
  })

  const request = {
    req_id: id,
    type: 'NETWORK'
  }
  Object.keys(req.body).forEach(key => request[key] = req.body[key])
  client.publish(setTopic, JSON.stringify(request), { qos: 2 })
})

module.exports = router
