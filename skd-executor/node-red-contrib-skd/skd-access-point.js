const redis = require('redis')
const validator = require('validator')

class AccessPointReader {
  constructor(config, log) {
    this.log_ = log
    this.mainDb_ = redis.createClient(config.redis_main)
    this.configDb_ = redis.createClient(config.redis_config)

    this.mainDb_.on('error', err => { log.error(`Redis main db error: ${err}`) })
    this.configDb_.on('error', err => { log.error(`Redis config db error: ${err}`) })
  }

  async read(uuid) {
    if (!validator.isUUID(uuid)) { throw new Error(`Invalid access point UUID: ${uuid}`) }

    const point = await new Promise((resolve, reject) => {
      this.mainDb_.hgetall(`access_point:${uuid}`, (err, res) => {
        if (err) { reject(new Error(`Error reading access point ${uuid} data: ${err}`)); return }

        res.subdevices = []
        Object.keys(res).forEach(key => {
          if (key.includes('subdevice:')) {
            const [device, address] = res[key].split(':', 2)
            res.subdevices.push({ device: device, address: address })
            delete res[key]
          }
        })
        resolve(res)
      })
    })

    point.subdevices = await this.readSubdevicesData(point.subdevices)
    return point
  }

  readSubdevicesData(subdevices) {
    const multi = this.configDb_.multi()
    subdevices.forEach(subdevice => {
      multi.hmget(`device_subdev:${subdevice.device}:${subdevice.address}`, 'address', 'type', err => {
        if (err) { this.log_.error(`Error getting device ${subdevice.device} subdevice ${subdevice.address} data: ${err}`) }
      })
      multi.hmget(`device:${subdevice.device}`, 'uuid', 'address', err => {
        if (err) { this.log_.error(`Error getting device ${subdevice.device} address: ${err}`) }
      })
    })

    return new Promise((resolve, reject) => {
      const ret = []
      multi.exec((err, results) => {
        if (err) { reject(new Error(`Error getting subdevices data: ${err}`)); return }

        if (!results.length) { resolve(ret); return }

        for (let i = 0; i < results.length; i += 2) {
          if (results[i] instanceof redis.RedisError) {
            reject(new Error(`Error getting subdevice data: ${results[i]}`))
            return
          }
          if (results[i+1] instanceof redis.RedisError) {
            reject(new Error(`Error getting device address: ${results[i+1]}`))
            return
          }

          const subdevice = {
            address: results[i][0],
            type: results[i][1],
            device_uuid: results[i+1][0],
            device_address: results[i+1][1]
          }
          ret.push(subdevice)
        }

        resolve(ret)
      })
    })
  }

  closeDbConnections() {
    this.mainDb_.quit()
    this.configDb_.quit()
  }
}

module.exports = function(RED) {
  function readAccessPoint(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const config = node.context().global.skdConfig
    const log = node.context().global.getLogger('EXECUTOR.ACCESS_POINT')
    const apReader = new AccessPointReader(config, log)

    node.on('input', msg => {
      log.debug(`Reading access point ${msg.payload.access_response.access_point_uuid} (${msg.payload.access_response.access_point_name}) data`)
      apReader.read(msg.payload.access_response.access_point_uuid)
        .then(point => {
          msg.payload.access_point = point
          log.debug(`Successfully read access point ${point.uuid}`)
          node.send(msg)
        })
        .catch(err => {
          const message = `Error reading access point ${msg.payload.access_response.access_point_uuid} (${msg.payload.access_response.access_point_name}): ${err.message}`
          log.error(message)
          node.error(message)
        })
    })

    node.on('close', () => {
      apReader.closeDbConnections()
    })
  }

  RED.nodes.registerType('skd-access-point', readAccessPoint)
}
