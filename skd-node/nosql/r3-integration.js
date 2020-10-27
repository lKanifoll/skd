/**
 * R3 integration model module
 * @module nosql/r3-integration
 */

const config = require('config')
const redis = require('redis')
const intel = require('intel')
const path = require('path')
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const configurator = require(path.join(__dirname, '../util/configurator'))

const log = intel.getLogger('REST.MODEL.R3.INTEGRATION')
const db = redis.createClient(config.redis_config)
db.on('error', err => log.critical(`Redis error: ${err}`))

process.on('SkdClose', () => db.quit())

replicator.on('r3ConfigChanged', () => configurator.sendRequest({ type: 'RELOAD R3 CONFIG' }))

class R3ConfigModel {
  constructor(data) {
    this.data_ = data
  }

  create() {
    return R3IntegrationModel.writeR3Config(this.data_)
  }

  json() { return this.data_ }
}

/**
 * @class R3IntegrationModel represents R3 integration configuration model
 * @alias R3IntegrationModel
 */
class R3IntegrationModel {

  static get TYPE() { return 'r3' }

  static readAllIds() {
    return new Promise(resolve => resolve([1]))
  }

  static async readList() {
    const int = await R3IntegrationModel.read()
    const config = new R3ConfigModel(await R3IntegrationModel.readR3Config())
    return [int, config]
  }

  /**
   * Read current R3 integration configuration
   * @return {Promise<R3IntegrationModel>} - current configuration
   */
  static async read() {
    const multi = db.multi()
    let state = 'INACTIVE'
    let controllers = []
    multi.get('r3_integration:state', (err, res) => {
      if (err) { log.error(`Error reading R3 integration state: ${err}`) }
      else { state = res || state }
    })
    multi.lrange('r3_integration:controllers', 0, -1, (err, res) => {
      if (err) { log.error(`Error reading R3 integration controllers list: ${err}`) }
      else { controllers = res || [] }
    })

    await new Promise((resolve, reject) => {
      multi.exec((err, res) => {
        if (err || res.some(item => item instanceof redis.RedisError)) {
          reject(new Error(`Error reading R3 integration list`))
        } else { resolve() }
      })
    })

    if (!controllers.length) { return new R3IntegrationModel({ state, connections: [] }) }

    const data = { state, connections: [] }
    controllers.forEach(ctl => {
      multi.hgetall('r3_integration:' + ctl, (err, res) => {
        if (err) { return log.error(`Error reading R3 controller integration for ${ctl}: ${err}`) }

        const int = { ms1_address: res.ms1_address, controller: ctl, ms1_baud_rate: Number.parseInt(res.ms1_baud_rate, 10) }
        delete res.ms1_baud_rate
        delete res.ms1_address
        delete res.controller
        int.zones = Object.keys(res).map(id => {
          const points = res[id]
          return { id: Number.parseInt(id, 10), access_points: points ? points.split(',') : [] }
        })
        data.connections.push(int)
      })
    })

    return new Promise((resolve, reject) => {
      multi.exec((err, res) => {
        if (err || res.some(item => item instanceof redis.RedisError)) { reject(new Error(`Error reading R3 integration configurations from db`)) }
        else { resolve(new R3IntegrationModel(data)) }
      }) // exec
    })
  }

  /**
   * Write new R3 integration configuration to db
   * @param  {object} data - new configuration
   * @return {Promise}      empty promise
   */
  static write(data) {
    const state = data.state
    const connections = data.connections.map(conn => {
      const ret = conn.zones.reduce((acc, zone) => { acc[zone.id.toString()] = zone.access_points.join(','); return acc }, {})
      ret.ms1_address = conn.ms1_address
      ret.ms1_baud_rate = conn.ms1_baud_rate
      ret.controller = conn.controller
      return ret
    })

    const connData = JSON.stringify(connections)
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('r3/set-integration.lua')
      if (!sha) { throw new Error(`Error writing R3 integration config to db: r3/set-integration.lua script not loaded to db`) }
      db.evalsha(sha, 2, state, connData, err => {
        if (err) { reject(new Error(`Error writing R3 integration config to db: ${err}`)) }
        else {
          configurator.sendRequest({ type: 'RELOAD R3 CONFIG' })
          replicator.replicate('r3/set-integration.lua', [state, connData], [])
            .catch(err => log.error(`Error replicating R3 integration config with 'r3/set-integration.lua': ${err.message}`))
          resolve()
        }
      })
    })
  }

  /**
   * Read current native R3 configuration
   * @return {Promise<object[]>} R3 native configurations
   */
  static async readR3Config() {
    const controllers = await new Promise((resolve, reject) => {
      db.lrange('r3_config:controllers', 0, -1, (err, res) => {
        if (err) { reject(new Error(`Error reading R3 native configurations list: ${err}`)) }
        else { resolve(res || []) }
      })
    })

    if (!controllers.length) { return [] }

    const multi = db.multi()
    const connections = []
    controllers.forEach(ctl => {
      multi.get('r3_config:' + ctl, (err, res) => {
        if (err) { log.error(`Error getting R3 native config for ${ctl}: ${err}`) }
        else { connections.push({ controller: ctl, configuration: JSON.parse(res || '{}') }) }
      })
    })

    return new Promise((resolve, reject) => {
      multi.exec((err, res) => {
        if (err || res.some(item => item instanceof redis.RedisError)) {
          reject(new Error(`Error reading R3 native configuration from db`))
        } else {
          resolve(connections)
        }
      })
    })
  }

  /**
   * Set new native R3 configuration
   * @param  {object[]} config - new native config
   * @return {Promise}        empty promise
   */
  static writeR3Config(config) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('r3/set-config.lua')
      if (!sha) { throw new Error(`Error writing R3 config to db: r3/set-config.lua script not loaded to db`) }

      const controllers = [], configs = []
      config.forEach(item => { controllers.push(item.controller); configs.push(JSON.stringify(item.configuration)) })
      db.evalsha(sha, 2, JSON.stringify(controllers), JSON.stringify(configs), err => {
        if (err) { reject(new Error(`Error writing R3 config to db: ${err}`)) }
        else {
          configurator.sendRequest({ type: 'RELOAD R3 CONFIG' })
          replicator.replicate('r3/set-config.lua', [config], [])
            .catch(err => log.error(`Error replicating R3 config with 'r3/set-config.lua': ${err.message}`))
          resolve()
        }
      })
    })
  }

  /**
   * Create new R3IntegrationModel instance
   * @param {object} data - configuration raw data
   */
  constructor(data) {
    this.data_ = data
  }

  create() {
    if ('state' in this.data_) {
      return R3IntegrationModel.write(this.data_)
    } else {
      const model = new R3ConfigModel(this.data_)
      return model.create()
    }
  }

  setRevision() {
    return Promise.resolve()
  }

  /**
   * Get JSON representation of R3 integration config
   * @return {object} config as JSON
   */
  json() { return this.data_ }
}

module.exports = R3IntegrationModel
