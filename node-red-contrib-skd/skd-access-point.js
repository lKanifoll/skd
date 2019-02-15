const redis = require('redis')

class AccessPointReader {
  constructor(config, log) {
    this.log_ = log
    this.db_ = redis.createClient(config.redis_main)

    this.db_.on('error', err => { log.error(`Redis main db error: ${err}`) })
  }

  read() {

  }

  closeDbConnection() {
    this.db_.close()
  }
}

module.exports = function(RED) {
  function accessPoint(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const config = node.context().global.skdConfig
    const log = node.context().getLogger('N-R.ACCESS_POINT')
    const apReader = new AccessPointReader(config, log)

    node.on('close', () => {
      apReader.closeDbConnection()
    })
  }

  RED.nodes.registerType('skd-access-point', accessPoint)
}
