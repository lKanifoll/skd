const mqtt = require('mqtt')

function listener(RED) {
  function startListener(config) {
    RED.nodes.createNode(this, config)

    const node = this
    const client = mqtt.connect('mqtt://localhost')
    node.status({ fill:'yellow', shape: 'ring', text: 'disconnected' })

    client.on('error', err => { console.error(`Error connecting to mqtt client: ${err}`) })

    client.on('connect', () => {
      node.log(`Successfully connected to MQTT`)

      client.subscribe('/221177ee-f8a8-4ddb-9c9b-cbef37d2e4b1/events/hardware', err => {
        if (err) { console.error(`Error subscribeing to hardware events: ${err}`); return }

        node.status({ fill: 'green', shape: 'dot', text: 'connected' })
      })
    })

    client.on('message', (_topic, message) => {
      node.debug(`Got new hardware event: ${message}`)
      const msg = { payload: JSON.parse(message) }
      node.send(msg)
    })

    // Cleanup on close
    node.on('close', done => {
      client.end(() => done())
    })
  }

  RED.nodes.registerType('skd-hardware-listener', startListener)
}

module.exports = listener
