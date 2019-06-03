const redis = require('redis')

class AccessRequestCreator {
  constructor(config, log) {
    this.config_ = config
    this.log_ = log
    this.mainDb_ = redis.createClient(config.redis_main)
    this.configDb_ = redis.createClient(config.redis_config)

    this.mainDb_.on('error', err => { this.log_.error(`Main db error: ${err}`) })
    this.configDb_.on('error', err => { this.log_.error(`Config db error: ${err}`) })
  }

  async createAccessRequest(event, requestId) {
    this.log_.debug(`Handling CARD READ event for card ${event.data} on ${event.device_addr}:${event.subdev_addr}`)

    // Get access point and user UUIDs
    const [[deviceUuid, point], user] = await Promise.all([
      this.getDeviceAndAccessPoint(this.config_.serial, event.device_addr, event.subdev_addr),
      this.getCardUser(event.data)
    ])

    let ok = true
    if (!user.uuid) {
      this.log_.warn(`Access request for card ${event.data} with no user`)
    }
    if (!point) {
      this.log_.warn(`Reader ${this.config_.serial}:${event.device_addr}:${event.subdev_addr} with no access point activated!`)
      ok = false
    }

    if (ok) {
      this.log_.debug(`Got access creds: ${point.uuid} (${point.name}), ${user.uuid} (${user.name})`)
      let from = '', to = ''
      const active = `${deviceUuid}:${event.subdev_addr}`
      switch (point.type) {
        case 'single':
          from = point.terra
          to = point.terra
          if (active !== point.reader) {
            throw new Error(`Reader and terra mismatch for access point: ${JSON.stringify(point)}`)
          }
          break
        case 'double':
        case 'turnstile':
          if (point.side_a_reader === active) {
            from = point.side_a_terra
            to = point.side_b_terra
          } else if (point.side_b_reader === active) {
            from = point.side_b_terra
            to = point.side_a_terra
          } else {
            throw new Error(`Reader and terra mismatch for access point: ${JSON.stringify(point)}`)
          }
          break
      }

      const accessRequest = {
        req_id: requestId,
        timestamp: new Date().getTime(),
        reason: 'ACCESS REQUEST',
        type: 'REQUEST',
        user_uuid: user.uuid,
        user_name: user.name,
        card_code: event.data,
        card_privilege: user.privilege,
        device_uuid: deviceUuid,
        from: from,
        to: to,
        access_point_uuid: point.uuid,
        access_point_name: `ТП "${point.name}"`,
        access_point_privilege: point.privilege
      }
      return accessRequest
    }

    return null
  }

  findDeviceByAddr(controller, devAddr) {
    return new Promise((resolve, reject) => {
      this.configDb_.get(`device_search:${this.config_.serial}:${devAddr}`, (err, res) => {
        if (err) { reject(new Error(`Error getting device ${controller}:${devAddr}: ${err}`)); return }

        if (res) {
          resolve(res)
        } else {
          this.log_.warn(`Device ${controller}:${devAddr} was not found in db!`)
          resolve(null)
        }
      })
    })
  }

  async getAccessPoint(devUuid, subdevAddr) {
    const uuid = await new Promise((resolve, reject) => {
      this.configDb_.hget(`device_subdev:${devUuid}:${subdevAddr}`, 'access_point', (err, res) => {
        if (err) { reject(new Error(`Error getting access point for subdevice ${subdevAddr} of device ${devUuid}: ${err}`)); return }
        resolve(res)
      })
    })

    if (!uuid) { return null }

    const ap = await new Promise((resolve, reject) => {
      this.mainDb_.hgetall(`access_point:${uuid}`, (err, res) => {
        if (err) { reject(new Error(`Error getting access point ${uuid} name: ${err}`)); return }
        if (res === null) { reject(new Error(`Access point ${uuid} does not exist`)); return }
        resolve(res)
      })
    })

    return ap
  }

  async getDeviceAndAccessPoint(controller, devAddr, subdevAddr) {
    const uuid = await this.findDeviceByAddr(controller, devAddr)
    if (uuid === null) { return [null, null] }

    const ap = await this.getAccessPoint(uuid, subdevAddr)
    return [uuid, ap]
  }

  async getCardUser(code) {
    // Get card data
    const ret = { uuid: '', name: '', privilege: 0 }
    await new Promise((resolve, reject) => {
      this.mainDb_.hmget(`card:${code}`, 'user_uuid', 'privilege', (err, res) => {
        if (err) { reject(new Error(`Error getting card data from redis: ${err}`)) }
        else {
          ret.uuid = res[0]
          ret.privilege = res[1]
          resolve()
        }
      })
    })

    if (!ret.uuid) { return { uuid: '', name: '', privilege: 0 } }

    // Get user full name
    this.log_.verbose(`Getting user ${ret.uuid} full name`)
    ret.name = await new Promise(resolve => {
      this.mainDb_.hmget(`staff:${ret.uuid}`, 'surname', 'name', 'second_name', (err, res) => {
        if (err) { reject(new Error(`Error getting user ${ret.uuid} full name: ${err}`)) }
        else { resolve(`${res[0]} ${res[1]} ${res[2]}`) }
      })
    })

    return ret
  }

  closeDbConnections() {
    this.mainDb_.quit()
    this.configDb_.quit()
  }
}


module.exports = function(RED) {
  function createRequest(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this
    const log = node.context().global.getLogger('EXECUTOR.ACCESS_REQUEST')
    const config = node.context().global.skdConfig
    const creator = new AccessRequestCreator(config, log)

    node.on('input', msg => {
      const ctx = node.context().global
      creator.createAccessRequest(msg.payload, ++ctx.requestId)
        .then(request => {
          if (request === null) {
            log.warn(`Unable to create access request from ${JSON.stringify(msg.payload)}`)
          } else {
            msg.payload.access_request = request
            msg.payload.device_uuid = request.device_uuid
            delete request.device_uuid
            this.send(msg)
          }
        })
        .catch(err => {
          const message = `Error creating access request from ${JSON.stringify(msg.payload)}: ${err.message}`
          log.error(message)
          node.error(message)
        })
    })

    node.on('close', () => {
      creator.closeDbConnections()
    })
  }

  RED.nodes.registerType('skd-access-request', createRequest)
}
