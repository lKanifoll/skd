const mqtt = requite('mqtt')

module.exports = function(RED) {
  function accessService(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('N-R.ACCESS_SERVICE')
    const config = node.context().global.skdConfig

    const client = mqtt.connect(config.mqtt_server)
    node.status({ fill:'yellow', shape: 'ring', text: 'disconnected' })

    client.on('error', err => { log.error(`Error connecting to MQTT client ${config.mqtt_server}: ${err}`) })

    client.on('connect', () => {
      log.info(`Successfully connected to MQTT client`)

      
    })
  }

  RED.nodes.registerType('skd-access-service', accessService)
}
