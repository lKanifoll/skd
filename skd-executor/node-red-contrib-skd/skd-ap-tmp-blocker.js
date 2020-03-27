const mqtt = require('mqtt')
const redis = require('redis')

module.exports = function(RED) {
  function blocker(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const config = node.context().global.skdConfig
    const log = node.context().global.getLogger('EXECUTOR.AP_TMP_BLOCKER')

    const db = redis.createClient(config.redis_main)
    const client = mqtt.connect(config.mqtt_server)
    // const topic = '/' + config.serial + config.automation_topic

    db.on('error', err => log.critical(`Redis error: ${err}`))

    node.status({ fill: 'yellow', shape: 'ring', text: 'disconnected' })
    client.on('connect', () => {
      log.info(`Successfully connected to MQTT server: ${config.mqtt_server}`)
      node.status({ fill: 'green', shape: 'dot', text: 'connected' })
    })

    node.on('close', done => {
      db.quit(() => client.end(done()))
    })
  }

  RED.nodes.registerType('skd-ap-tmp-blocker', blocker)
}
