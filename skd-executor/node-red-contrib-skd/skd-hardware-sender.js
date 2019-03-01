const mqtt = require('mqtt')

module.exports = function(RED) {
  function sender(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.HARDWARE_SENDER')
    const config = node.context().global.skdConfig
    const hwTopic = '/' + config.serial + config.hardware_commands_topic

    const client = mqtt.connect(config.mqtt_server)
    node.status({ fill: 'yellow', shape: 'ring', text: 'disconnected' })

    client.on('error', err => { log.error(`Error connecting to MQTT server: ${err}`) })

    client.on('connect', () => {
      log.info(`Successfully connected to MQTT server`)
      node.status({ fill: 'green', shape: 'dot', text: 'connected' })
    })

    node.on('input', msg => {
      try {
        log.debug(`Sending ${msg.payload.commands.length} hardware commands`)
        msg.payload.commands.forEach(command => {
          const message = JSON.stringify(command)
          client.publish(hwTopic, message, { qos: 2 }, err => {
            if (err) { log.error(`Error sending hardware command (${message}): ${err}`) }
          })
        })
      } catch (err) {
        const message = `Error sending hardware commands: ${err.message}`
        log.error(message)
        node.error(message)
      }
    })

    node.on('close', done => {
      client.end(() => done())
    })
  }

  RED.nodes.registerType('skd-hardware-sender', sender)
}
