const redis = require('redis')

class Util {
  /**
   * Scan redis database with match pattern
   * @param  {object}   db      - redis db instance
   * @param  {string}   cursor  - cursor to search from
   * @param  {string}   pattern - match pattern
   * @param  {array}   out      - output array of found instances
   * @param  {module:nosql/util~Util#scanCallback} callback - called on completeon or error
   */
  static scan(db, cursor, pattern, out, callback) {
    db.scan(cursor, 'match', pattern, (err, result) => {
      if (err) {
        callback(err, null)
      } else {
        result[1].forEach(data => { out.push(data) })
        cursor = result[0]
        if(cursor === '0') {
          callback(null, out)
        } else {
          Util.scan(db, cursor, pattern, out, callback)
        }
      }
    })
  }
}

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
    if (!user) {
      this.log_.warn(`Access request for card ${event.data} with no user`)
      ok = false
    }
    if (!point) {
      this.log_.warn(`Reader ${this.config_.serial}:${event.device_addr}:${event.subdev_addr} with no access point activated!`)
      ok = false
    }

    if (ok) {
      this.log_.debug(`Got access creds: ${point.uuid} (${point.name}), ${user.uuid} (${user.name})`)
      let from = '', to = ''
      const active = `${deviceUuid}:${event.subdev_addr}`
      if (point.side_a_reader === active) {
        from = point.side_a_terra
        to = point.side_b_terra
      } else if (point.side_b_reader === active) {
        from = point.side_b_terra
        to = point.side_a_terra
      } else {
        throw new Error(`Reader and terra mismatch for access point: ${JSON.stringify(point)}`)
      }

      const accessRequest = {
        req_id: requestId,
        timestamp: new Date().getTime(),
        type: 'ACCESS REQUEST',
        category: 'REQUEST',
        reason: `Событие оборудования "${event.type}"`,
        user_uuid: user.uuid,
        user_name: user.name,
        card_code: event.data,
        device_uuid: deviceUuid,
        from: from,
        to: to,
        access_point_uuid: point.uuid,
        access_point_name: `ТП "${point.name}"`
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
      this.mainDb_.hmget(`access_point:${uuid}`, 'uuid', 'name', 'side_a_reader', 'side_b_reader', 'side_a_terra', 'side_b_terra', (err, res) => {
        if (err) { reject(new Error(`Error getting access point ${uuid} name: ${err}`)); return }
        if (res === null) { reject(new Error(`Access point ${uuid} does not exist`)); return }
        const ret = {
          uuid: res[0],
          name: res[1],
          side_a_reader: res[2],
          side_b_reader: res[3],
          side_a_terra: res[4],
          side_b_terra: res[5]
        }
        resolve(ret)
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
    const ret = { uuid: '', name: '' }
    ret.uuid = await new Promise((resolve, reject) => {
      this.mainDb_.hget(`card:${code}`, 'user_uuid', (err, res) => {
        if (err) { reject(new Error(`Error getting user_uuid from redis: ${err}`)) }
        else {
          resolve(res)
        }
      })
    })

    if (!ret.uuid) { return null }

    // Get user full name
    this.log_.verbose(`Getting user ${ret.uuid} full name`)
    ret.name = await new Promise(resolve => {
      const multi = this.mainDb_.multi()
      const key = `staff:${ret.uuid}`
      const array = ['surname', 'name', 'second_name']
      array.forEach(tag => {
        multi.hget(key, tag, err => {
          if (err) { this.log_.error(`Error getting user ${ret.uuid} ${tag}: ${err}`) }
        })
      })

      multi.exec((err, results) => {
        if (err) { reject(new Error(`Error getting user ${ret.uuid} full name: ${err}`)); return }

        for (let res of results) {
          if (res instanceof redis.RedisError) {
            reject(Error(`Error getting user ${ret.uuid} full name: ${res}`))
            return
          }
        }

        resolve(`${results[0]} ${results[1]} ${results[2]}`)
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
    const log = node.context().global.getLogger('N-R.ACCESS_REQUEST')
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
