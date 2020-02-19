const redis = require('redis')

async function getAutomations(db, deviceUuid, subdevAddr) {
  const uuids = await new Promise((resolve, reject) => {
    db.lrange('access_points_automation_sensor:' + deviceUuid + ':' + subdevAddr, 0, -1, (err, res) => {
      if (err) { return reject(new Error(`Error getting sensor automations from db: ${err}`)) }
      resolve(res)
    })
  })

  const multi = db.multi()
  const autos = []
  uuids.forEach(uuid => {
    multi.hgetall('access_points_automation:' + uuid, (err, res) => {
      if (!err) { autos.push(res) }
    })
  })

  await new Promise((resolve, reject) => {
    multi.exec(err => {
      if (err) { return reject(new Error(`Error getting automations data from db: ${err}`)) }
      resolve()
    })
  })

  autos.forEach(auto => {
    multi.lrange('access_points_automation_points:' + auto.uuid, 0, -1, (err, res) => {
      if (err) { auto.access_points = [] }
      else { auto.access_points = res }
    })
  })

  await new Promise((resolve, reject) => {
    multi.exec(err => {
      if (err) { return reject(new Error(`Error getting automations access points list from db: ${err}`)) }
      resolve()
    })
  })

  return autos
}

module.exports = function(RED) {
  function automation(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.SKD_AP_AUTOMATION')
    const config = node.context().global.skdConfig
    const db = redis.createClient(config.redis_main)

    db.on('error', err => log.critical(`Redis error: ${err}`))

    node.on('input', async msg => {
      const event = msg.payload
      try {
        const autos = await getAutomations(db, event.device.uuid, event.subdev_addr)
        autos.forEach(auto => {
          if ((auto.sensor_type === 'NC' && !event.data.state) || (auto.sensor_type === 'NO' && event.data.state)) {
            //  Send notification
            node.send({
              payload: {
                type: 'WARN',
                reason: `Сработала автоматизация точек прохода "${auto.name}"`,
                source: auto.uuid,
                source_type: 'SERVICE',
                error_code: 3003
              }
            })

            // Set access points state
          }
        })
      } catch (err) {
        log.error(`Error handling automation on device: ${event.device.uuid}:${event.subdev_addr}: ${err.message}`)
      }
    })

    node.on('close', done => db.quit(done))
  }

  RED.nodes.registerType('skd-ap-automation', automation)
}
