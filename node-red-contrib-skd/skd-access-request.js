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
    this.accessPoint_ = null
    this.activeReader_ = null

    this.mainDb_.on('error', err => { this.log_.error(`Main db error: ${err}`) })
    this.configDb_.on('error', err => { this.log_.error(`Config db error: ${err}`) })
  }

  async createAccessRequest(event, requestId) {
    this.log_.debug(`Handling CARD READ event for card ${event.data} on ${event.device_addr}:${event.subdev_addr}`)

    // Get access point and user UUIDs
    // const [deviceUuid, user] = [null, null]
    const [deviceUuid, user] = await Promise.all([
      this.getDeviceAccessPoint(this.config_.serial, event.device_addr, event.subdev_addr),
      this.getCardUser(event.data)
    ])

    this.activeReader_ = {
      device_uuid: deviceUuid,
      device_addr: event.device_addr,
      subdev_addr: event.subdev_addr
    }

    let ok = true
    if (!user) {
      this.log_.warn(`Access request for card ${event.data} with no user`)
      ok = false
    }
    if (!this.accessPoint_) {
      this.log_.warn(`Reader ${this.config_.serial}:${event.device_addr}:${event.subdev_addr} with no access point activated!`)
      ok = false
    }

    if (ok) {
      this.log_.debug(`Got access creds: ${this.accessPoint_.uuid} (${this.accessPoint_.name}), ${user.uuid} (${user.name})`)
      const accessRequest = {
        req_id: requestId,
        timestamp: Math.floor(new Date()/1000),
        type: 'ACCESS REQUEST',
        category: 'REQUEST',
        user_uuid: user.uuid,
        user_name: user.name,
        card_code: event.data,
        access_point_uuid: this.accessPoint_.uuid,
        access_point_name: `ТП "${this.accessPoint_.name}"`
      }
      return accessRequest
    }

    return null
  }

  findDeviceKeyByAddr(controller, devAddr) {
    return new Promise((resolve, reject) => {
      const found = []
      Util.scan(this.configDb_, '0', `device_search:${this.config_.serial}:${devAddr}:*`, found, err => {
        if (err) {
          reject(new Error(`Error scanning redis for device ${controller}:${devAddr}: ${err}`))
          return
        }

        if (found.length) {
          if (found.length > 1) {
            this.log_.warn(`More than one device found on controller ${controller} with the same address ${devAddr}: ${JSON.stringify(found)}`)
          }
          resolve(found[0])
        } else {
          this.log_.warn(`Device ${controller}:${devAddr} was not found in db!`)
          resolve(null)
        }
      })
    })
  }

  getDeviceId(key) {
    return new Promise(resolve => {
      this.configDb_.get(key, (err, res) => {
        if (err) { reject(new Error(`Error getting device ${controller}:${devAddr} UUID from redis: ${err}`)); return }
        resolve(res)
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

    this.accessPoint_ = await new Promise((resolve, reject) => {
      this.mainDb_.hmget(`access_point:${uuid}`, 'uuid', 'name', (err, res) => {
        if (err) { reject(new Error(`Error getting access point ${uuid} name: ${err}`)); return }
        if (res === null) { reject(new Error(`Access point ${uuid} does not exist`)); return }
        const ret = {
          uuid: res[0],
          name: res[1]
        }
        resolve(ret)
      })
    })

    return this.accessPoint_
  }

  async getDeviceAccessPoint(controller, devAddr, subdevAddr) {
    const key = await this.findDeviceKeyByAddr(controller, devAddr)
    if (key === null) { return null }

    const uuid = await this.getDeviceId(key)
    if (uuid === null) { return null }

    await this.getAccessPoint(uuid, subdevAddr)
    return uuid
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
    this.log_.debug(`Getting user ${ret.uuid} full name`)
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
            log.error(`Unable to create access request from ${JSON.stringify(msg.payload)}`)
          } else {
            msg.payload = request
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
