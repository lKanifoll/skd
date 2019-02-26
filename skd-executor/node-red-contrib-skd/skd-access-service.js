const mqtt = require('mqtt')

function removeRequest(id, map) {
  if (id in map) {
    delete map[id.toString()]
    map.size -= 1
  }
}

module.exports = function(RED) {
  function accessService(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.ACCESS_SERVICE')
    const config = node.context().global.skdConfig
    const commandsTopic = '/' + config.serial + config.access_commands_topic
    const eventsTopic = '/' + config.serial + config.access_events_topic

    const msgMap = {}

    const client = mqtt.connect(config.mqtt_server)
    node.status({ fill: 'yellow', shape: 'ring', text: 'disconnected' })

    client.on('error', err => { log.error(`Error connecting to MQTT client ${config.mqtt_server}: ${err}`) })

    client.on('connect', () => {
      log.info(`Successfully connected to MQTT client`)

      client.subscribe(commandsTopic, { qos: 2 }, err => {
        if (err) { log.error(`Error subscribing to access commands topic: ${err}`) }
        else { node.status({ fill: 'green', shape: 'dot', text: 'connected' }) }
      })
    })

    client.on('message', (_topic, message) => {
      log.debug(`Got access command: ${message}`)
      const resp = JSON.parse(message)
      const session = msgMap[resp.req_id]
      clearTimeout(session.timer_id)
      delete msgMap[resp.req_id]
      msgMap.size -= 1
      if (session.data) {
        session.data.access_response = resp
        node.send({ payload: session.data })
      } else {
        log.warn(`Unexpected or late access response received: ${message}`)
      }
    })

    node.on('input', msg => {
      if (msgMap.size > 1000) {
        log.error(`Access requests queue is too big (${msgMap.size})! Dropping new access request #${msg.payload.access_request.req_id}`)
        return
      }
      
      const message = JSON.stringify(msg.payload.access_request)
      const id = msg.payload.access_request.req_id
      const timerId = setTimeout(() => { removeRequest(id, msgMap) }, 10000)
      msgMap[id.toString()] = { data: msg.payload, timer_id: timerId }
      msgMap.size += 1
      log.debug(`Sending access request: ${message}`)
      client.publish(eventsTopic, message, { qos: 2 }, err => {
        if (err) { log.error(`Error sending access request (${message}): ${err}`) }
      })
    })

    node.on('close', done => {
      client.end(() => done())
    })
  }

  RED.nodes.registerType('skd-access-service', accessService)
}
