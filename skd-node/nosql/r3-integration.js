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

const log = intel.getLogger('REST.MODEL.R3.INTEGRATION')
const db = redis.createClient(config.redis_config)
db.on('error', err => log.crititcal(`Redis error ${err}`))

/**
 * @class R3IntegrationModel represents R3 integration configuration model
 * @alias R3IntegrationModel
 */
class R3IntegrationModel {

  /**
   * Read current R3 integration configration
   * @return {Promise<R3IntegrationModel>} - current configuration
   */
  static read() {
    return new Promise((resolve, reject) => {
      db.hgetall('r3_integration', (err, res) => {
        if (err) { return reject(new Error(`Error reading r3 integration config from db: ${err}`)) }
        if (!res) { return resolve(new R3IntegrationModel({ state: 'INACTIVE', zones: [] })) }
        const data = {}
        const fields = ['state', 'connected_controller', 'ms1_address']
        fields.forEach(item => { data[item] = res[item]; delete res[item] })
        data.zones = Object.keys(res).map(id => {
          const points = res[id]
          return { id: Number.parseInt(id, 10), access_points: points ? points.split(',') : [] }
        })
        resolve(new R3IntegrationModel(data))
      })
    })
  }

  /**
   * Write new R3 integration configuration to db
   * @param  {object} data - new configuration
   * @return {Promise}      empty promise
   */
  static write(data) {
    const update = data.zones.reduce((acc, zone) => { acc[zone.id.toString()] = zone.access_points.join(','); return acc }, {})
    update.state = data.state
    update.connected_controller = data.connected_controller
    update.ms1_address = data.ms1_address
    const updateData = JSON.stringify(update)
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('r3/set-integration.lua')
      if (!sha) { throw new Error(`Error writing r3 integration config to db: r3/set-integration.lua script not loaded to db`) }
      db.evalsha(sha, 1, updateData, err => {
        if (err) { reject(new Error(`Error writing r3 integration config to db: ${err}`)) }
        else {
          replicator.replicate('r3/set-integration.lua', [updateData], [])
            .catch(err => log.error(`Error replicating r3 integration config with 'r3/set-integration.lua': ${err.message}`))
          resolve()
        }
      })
    })
  }

  /**
   * Read current native R3 configuration
   * @return {Promise<string>} R3 native configuration as JSON string
   */
  static readR3Config() {
    return new Promise((resolve, reject) => {
      db.get('r3_config', (err, res) => {
        if (err) { return reject(new Error(`Error reading R3 configuration from db: ${err}`)) }
        log.warn(`Got config: ${res}`)
        resolve(res || '{}')
      })
    })
  }

  /**
   * Set new native R3 configuration
   * @param  {object} config - new native config
   * @return {Promise}        empty promise
   */
  static writeR3Config(config) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('r3/set-config.lua')
      if (!sha) { throw new Error(`Error writing r3 config to db: r3/set-config.lua script not loaded to db`) }
      log.warn(`Saving config: ${JSON.stringify(config)}`)
      db.evalsha(sha, 1, JSON.stringify(config), err => {
        if (err) { reject(new Error(`Error writing r3 config to db: ${err}`)) }
        else {
          replicator.replicate('r3/set-config.lua', [config], [])
            .catch(err => log.error(`Error replicating r3 config with 'r3/set-config.lua': ${err.message}`))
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

  /**
   * Get JSON representation of R3 integration config
   * @return {object} config as JSON
   */
  json() { return this.data_ }
}

module.exports = R3IntegrationModel
