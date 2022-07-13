module.exports = function(RED) {
  function logger(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)
    const node = this
    const log = node.context().global.getLogger('EXECUTOR.PAYLOAD_LOGGER')

    node.on('input', msg => {
      log.debug(`Payload contain ${JSON.stringify(msg.payload)}`)
    })
  }

  RED.nodes.registerType('skd-payload-logger', logger)
}
