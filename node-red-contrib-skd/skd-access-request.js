const redis = require('redis')

let requestId = 0

module.exports = function(RED) {
  function createRequest(config) {
    RED.nodes.createNode(this, config)

    const node = this
    node.on('input', msg => {
      msg.payload.req_id = ++requestId
      this.send(msg)
    })
  }

  RED.nodes.registerType('skd-access-request', createRequest)
}
