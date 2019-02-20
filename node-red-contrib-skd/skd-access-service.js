const mqtt = require('mqtt')

function removeRequest(id, map) {
  delete map[id.toString()]
}

module.exports = function(RED) {
  function accessService(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('N-R.ACCESS_SERVICE')
    const config = node.context().global.skdConfig
    const commandsTopic = '/' + config.serial + config.access_commands_topic
    const eventsTopic = '/' + config.serial + config.access_events_topic

    const msgMap = {}

    const client = mqtt.connect(config.mqtt_server)
    node.status({ fill: 'yellow', shape: 'ring', text: 'disconnected' })

    client.on('error', err => { log.error(`Error connecting to MQTT client ${config.mqtt_server}: ${err}`) })

    client.on('connect', () => {
      log.info(`Successfully connected to MQTT client`)

      client.subscribe(commandsTopic, err => {
        if (err) { log.error(`Error subscribing to access commands topic: ${err}`) }
        else { node.status({ fill: 'green', shape: 'dot', text: 'connected' }) }
      })
    })

    client.on('message', (_topic, message) => {
      log.debug(`Got access command: ${message}`)
      const resp = JSON.parse(message)
      const payload = msgMap[resp.req_id]
      delete msgMap[resp.req_id]
      if (payload) {
        payload.access_response = resp
        node.send({ payload: payload })
      } else {
        log.warn(`Unexpected or late access response received: ${message}`)
      }
    })

    node.on('input', msg => {
      const message = JSON.stringify(msg.payload.access_request)
      const id = msg.payload.access_request.req_id
      msgMap[id.toString()] = msg.payload
      setTimeout(() => { removeRequest(id, msgMap) }, 10000)
      log.debug(`Sending access request: ${message}`)
      client.publish(eventsTopic, message)
    })

    node.on('close', done => {
      client.end(() => done())
    })
  }

  RED.nodes.registerType('skd-access-service', accessService)
}
