const mqtt = require('mqtt')

module.exports = function(RED) {
  function errorEmitter(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.DEVICE_ERROR_EMITTER')
    const config = node.context().global.skdConfig
    const client = mqtt.connect(config.mqtt_server)
    const topic = '/' + config.serial + config.audit_events_topic

    client.on('connect', () => {
      log.info(`Successfully connected to ${topic}`)
    })

    client.on('error', err => {
      log.error(`MQTT error: ${err.message}`)
    })

    node.on('input', msg => {
      // log.debug(`Sending device error audit message`)
      // const msg = {
      //   type: 'AUDIT',
      //
      // }
      // client.publish(topic, JSON.stringify(msg), { qos: 2 })
    })

    node.on('close', done => {
      client.end(() => done())
    })
  }

  RED.nodes.registerType('skd-device-error-emitter', errorEmitter)
}
