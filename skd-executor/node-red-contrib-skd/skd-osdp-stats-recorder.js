const redis = require('redis')

module.exports = function(RED) {
  function osdpStatsRecorder(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTRO.OSDP_STATS')
    const config = node.context().global.skdConfig

    const db = redis.createClient(config.redis_private)
    db.on('error', err => log.critical(`Redis error: ${err}`))

    node.on('input', msg => {
      if (!msg.payload.devices) { return }

      const data = {}
      msg.payload.devices.forEach(device => {
        data[`${device.device_addr}`] = JSON.stringify({ rx: device.rx, tx: device.tx })
      })

      db.hmset('osdp-stats', data, err => {
        if (err) { log.error(`Error recording OSDP statistics to db: ${err}`) }
      })
    })

    node.on('close', done => db.quit(done))
  }

  RED.nodes.registerType('skd-osdp-stats-recorder', osdpStatsRecorder)
}
