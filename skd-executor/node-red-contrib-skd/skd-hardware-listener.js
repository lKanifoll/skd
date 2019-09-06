const mqtt = require('mqtt')

function listener(RED) {
  function startListener(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.HARDWARE_LISTENER')
    const config = node.context().global.skdConfig
    const hwTopic = '/'  + config.serial + config.hardware_events_topic

    const client = mqtt.connect(config.mqtt_server)
    node.status({ fill: 'yellow', shape: 'ring', text: 'disconnected' })

    client.on('error', err => { log.error(`Error connecting to mqtt client: ${err}`) })

    client.on('connect', () => {
      log.info(`Successfully connected to MQTT`)

      client.subscribe(hwTopic, { qos: 2 }, err => {
        if (err) { log.error(`Error subscribing to hardware events: ${err}`); return }

        node.status({ fill: 'green', shape: 'dot', text: 'connected' })
      })
    })

    client.on('message', (_topic, message) => {
      log.debug(`Got new hardware event: ${message}`)
      try {
        const msg = { payload: JSON.parse(message) }
        node.send(msg)
      } catch (err) {
        log.error(`Error parsing hardware event (${message}): ${err.message}`)
      }
    })

    // Cleanup on close
    node.on('close', done => {
      client.end(() => done())
    })
  }

  RED.nodes.registerType('skd-hardware-listener', startListener)
}

module.exports = listener
