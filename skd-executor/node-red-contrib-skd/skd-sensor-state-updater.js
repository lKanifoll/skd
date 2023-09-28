const mqtt = require('mqtt')

module.exports = function(RED) {
  function sensorUpdater(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)
    const node = this
    const config = node.context().global.skdConfig
    const log = node.context().global.getLogger('EXECUTOR.SENSOR_STATE_UPDATER')
    const client = mqtt.connect(config.mqtt_server)
    const controller = config.serial
    const topic = `/${controller}${config.sensor_state_update_topic}`

    node.on('input', msg => {
      const { device_addr, subdev_addr, data: { state }, subdevice: { type: subdev_type }, type } = msg.payload
      const message = { device_addr, subdev_addr, state, controller, subdev_type, type }

      log.debug(`Update sensor state ${JSON.stringify(message)}`)

      client.publish(topic, JSON.stringify(message), { qos: 2 })

      node.send(msg)
    })
  }

  RED.nodes.registerType('skd-sensor-state-updater', sensorUpdater)
}
