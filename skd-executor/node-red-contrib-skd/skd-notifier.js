const mqtt = require('mqtt')
const genUuid = require('uuid/v1')

module.exports = function(RED) {
  function notifier(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.NOTIFIER')
    const config = node.context().global.skdConfig
    const topic = '/' + config.serial + config.notification_events_topic

    const client = mqtt.connect(config.mqtt_server)
    node.status({ fill: 'yellow', shape: 'ring', text: 'disconnected' })
    client.on('connect', () => {
      log.info('Successfully connected to MQTT')
      node.status({ fill: 'green', shape: 'dot', text: 'connected' })
    })

    node.on('input', msg => {
      const event = msg.payload
      if (!event || !event.type || !event.reason) { return log.warn(`Bad notification event data: ${JSON.stringify(event)}`) }

      const data = {
        uuid: genUuid(),
        timestamp: Date.now(),
        tz_offset: process.env.TZ_OFFSET,
        type: event.type,
        reason: event.reason,
        controller: config.serial,
        source_type: event.source_type || 'HARDWARE',
        source: event.source || '',
        ...(event.access_points ? {access_points: event.access_points.join()} : '')
      }

      if (event.error_code) { data.error_code = event.error_code }
      client.publish(topic, JSON.stringify(data), { qos: 2 })
    })

    node.on('close', done => client.end(done))
  }

    RED.nodes.registerType('skd-notifier', notifier)
}
