const mqtt = require('mqtt')
const redis = require('redis')

function readApList(db) {
  return new Promise((resolve, reject) => {
    db.lrange('access_points_all', 0 , -1, (err, res) => {
      if (err) { reject(new Error(`Error reading access points list: ${err}`)) }
      else { resolve(res) }
    })
  })
}

module.exports = function(RED) {
  function apStateListener(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const config = node.context().global.skdConfig
    const log = node.context().global.getLogger('EXECUTOR.AP_STATE_LISTENER')
    const client = mqtt.connect(config.mqtt_server)
    const topic = '/' + config.serial + config.access_point_state_topic
    const db = redis.createClient(config.redis_main)

    db.on('error', err => log.critical(`Redis error: ${err}`))
    readApList(db)
      .then(uuids => {
        uuids.forEach(uuid => node.send({ payload: { type: 'ACCESS POINT STATE CHANGED', access_point_uuid: uuid } }))
      })
      .catch(err => { log.error(`Error reading current states: ${err.message}`) })

    node.status({ fill: 'yellow', shape: 'ring', text: 'disconnected' })
    client.on('connect', () => {
      client.subscribe(topic, { qos: 2}, err => {
        if (err) { return log.error(`Error subscribing to ${topic}: ${err.message}`) }
        log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
        node.status({ fill: 'green', shape: 'dot', text: 'connected' })
      })
    })

    client.on('message', (_topic, message) => {
      try {
        const event = JSON.parse(message)
        const msg = { payload: { type: 'ACCESS POINT STATE CHANGED', access_point_uuid: event.uuid } }
        node.send(msg)
      } catch (err) {
        log.error(`Error handling access point state update message: ${message}`)
      }
    })

    node.on('close', () => { client.end(); db.quit() })
  }

  RED.nodes.registerType('skd-ap-state-listener', apStateListener)
}
