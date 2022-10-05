const mqtt = require('mqtt')

const MAX_TIMEOUT = 30000
const MSG_MAP_MAX_SIZE = 100

function cleanupTimedoutRequests(reqMap) {
  const now = Date.now()
  for (let [key, value] of reqMap) {
    if (now - value.timestamp > MAX_TIMEOUT) {
      reqMap.delete(key)
    } else {
      break
    }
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

    const msgMap = new Map()
    const cleanupTimer = setInterval(() => { cleanupTimedoutRequests(msgMap) }, MAX_TIMEOUT)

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
      log.verbose(`Got access command: ${message}`)
      try {
        const resp = JSON.parse(message)
        if(resp.type === 'REQUEST'){
          return
        }
        const session = msgMap.get(resp.req_id)
        if (session && session.data) {
          session.data.access_response = resp
          session.data.access_point_uuid = session.data.access_request.access_point_uuid
          node.send({ payload: session.data })
          console.log("NODE SEND", session.data)
        } else {
          log.warn(`Unexpected or late access response received: ${message}`)
        }
        msgMap.delete(resp.req_id)
      } catch (err) {
        log.error(`Error handling access response (${message}) : ${err.message}`)
      }
    })

    node.on('input', msg => {
      if (!msg.payload) return
      if (msg.payload.access_execution) {
        // Access execution
        msg.payload.access_execution.access_response = msg.payload.access_response
        const message = JSON.stringify(msg.payload.access_execution)
        client.publish(eventsTopic, message, { qos: 2 }, err => {
          if (err) { log.error(`Error sending access execution event (${message}): ${err}`) }
        })
      } else {
        // Access request
        if (msgMap.size > MSG_MAP_MAX_SIZE) {
          log.error(`Access requests queue is too big (${msgMap.size})! Dropping all pending access requests`)
          msgMap.clear()
        }

        const message = JSON.stringify(msg.payload.access_request)
        const id = msg.payload.access_request.req_id
        msgMap.set(id, { data: msg.payload, timestamp: Date.now() })
        log.debug(`Sending access request: ${message}`)
        client.publish(eventsTopic, message, { qos: 2 }, err => {
          if (err) { log.error(`Error sending access request (${message}): ${err}`) }
        })
      }
    }) // input

    node.on('close', done => {
      clearInterval(cleanupTimer)
      client.end(() => done())
    })
  }

  RED.nodes.registerType('skd-access-service', accessService)
}
