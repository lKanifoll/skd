const redis = require('redis')

class DeviceResolver  {
  constructor(config, log) {
    this.log_ = log
    this.config_ = config
    this.db_ = redis.createClient(config.redis_config)
    this.db_.on('error', err => log.error(`Redis error: ${err.message}`))
  }

  /**
   * Find device by it's address
   * @param  {string} controller - device controller serial
   * @param  {string} devAddr    - device address on controller
   * @return {Promise<string>}            device uuid
   */
  async findDeviceByAddr(controller, devAddr) {
    let realController = controller
    let realDevAddr = devAddr

    // Check if we backuping another controller
    let [, line, addr] = devAddr.split('/')
    await new Promise((resolve, reject) => {
      this.db_.hgetall(`osdp_lines_backup:${controller}:line_${line}`, (err, res) => {
        if (err) { reject(new Error(`Error getting osdp lines backup config: ${err}`)); return }
        if (res) {
          realController = res.controller
          realDevAddr = `/${res.line}/${addr}`
        }
        resolve()
      })
    })

    return new Promise((resolve, reject) => {
      this.db_.get(`device_search:${realController}:${realDevAddr}`, (err, res) => {
        if (err) { reject(new Error(`Error getting device ${realController}:${realDevAddr}: ${err}`)); return }

        if (res) {
          res.address = `${realDevAddr}`
          resolve(res)
        } else {
          this.log_.warn(`Device ${realController}:${realDevAddr} was not found in db!`)
          resolve(null)
        }
      })
    })
  }

  async readData(controller, devAddr, subdevAddr) {
    const uuid = await this.findDeviceByAddr(controller, devAddr)
    if (!uuid) { return null }

    const multi = this.db_.multi()

    // Read device data
    let dev, subdev, inAuto
    multi.hgetall(`device:${uuid}`, (err, res) => {
      if (err) { return this.log_.error(`Error getting device data from db: ${err}`) }
      dev = res
    })

    multi.hgetall(`device_subdev:${uuid}:${subdevAddr}`, (err, res) => {
      if (err) { return this.log_.error(`Error getting subdevice data from db: ${err}`) }
      subdev = res
    })

    multi.select(this.config_.redis_main.db)
    multi.exists(`access_points_automation_sensor:${uuid}:${subdevAddr}`, (err, res) => {
      if (err) { return this.log_.error(`Error checking subdevice automation attachment: ${err}`) }
      inAuto = !!res
    })
    multi.select(this.config_.redis_config.db)

    await new Promise((resolve, reject) => {
      multi.exec(err => {
        if (err) { return reject(new Error(`Error reading device data: ${err}`)) }
        resolve()
      })
    })

    subdev.is_in_use = !!(subdev.access_point || subdev.notification || inAuto)

    return [dev, subdev]
  }
}

module.exports = function(RED) {
  function readDevice(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const config = node.context().global.skdConfig
    const log = node.context().global.getLogger('EXECUTOR.DEVICE')

    const resolver = new DeviceResolver(config, log)

    node.on('input', async msg => {
      const event = msg.payload
      try {
        const [device, subdevice] = await resolver.readData(config.serial, event.device_addr, event.subdev_addr)
        if (!device || !subdevice) {
          log.warn(`Could not resolve device by address: ${event.device_addr}:${event.subdev_addr}`)
          return
        }

        event.device = device
        event.subdevice = subdevice

        node.send(msg)
      } catch (err) {
        log.error(`Error resolving device ${event.device_addr}:${event.subdev_addr}: ${err.message}`)
      }
    })
  }

  RED.nodes.registerType('skd-device', readDevice)
}
