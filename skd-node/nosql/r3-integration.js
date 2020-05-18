const config = require('config')
const redis = require('redis')
const intel = require('intel')
const path = require('path')
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))

const log = intel.getLogger('REST.MODEL.R3.INTEGRATION')
const db = redis.createClient(config.redis_config)
db.on('error', err => log.crititcal(`Redis error ${err}`))

class R3IntegrationModel {
  static read() {
    return new Promise((resolve, reject) => {
      db.hgetall('r3_integration', (err, res) => {
        if (err) { return reject(new Error(`Error reading r3 integration config from db: ${err}`)) }
        if (!res) { return resolve(new R3IntegrationModel({ state: 'INACTIVE', zones: [] })) }
        const state = res.state
        delete res.state
        const zones = Object.keys(res).map(id => {
          const points = res[id]
          return { id: Number.parseInt(id, 10), access_points: points ? points.split(',') : [] }
        })
        resolve(new R3IntegrationModel({ state, zones }))
      })
    })
  }

  static write(data) {
    const update = data.zones.reduce((acc, zone) => { acc[zone.id.toString()] = zone.access_points.join(','); return acc }, {})
    update.state = data.state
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

  static readR3Config() {
    return new Promise((resolve, reject) => {
      db.get('r3_config', (err, res) => {
        if (err) { reject(new Error(`Error reading R3 configuration from db: ${err}`)) }
        resolve(res || "{}")
      })
    })
  }

  static writeR3Config(config) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('r3/set-config.lua')
      if (!sha) { throw new Error(`Error writing r3 config to db: r3/set-config.lua script not loaded to db`) }
      db.evalsha(sha, 1, config, err => {
        if (err) { reject(new Error(`Error writing r3 config to db: ${err}`)) }
        else { resolve() }
      })
    })
      .then(() => replicator.replicate('r3/set-config.lua', [config], [])
        .catch(err => log.error(`Error replicating r3 config with 'r3/set-config.lua': ${err.message}`)))
  }

  constructor(data) {
    this.data_ = data
  }

  json() { return this.data_ }
}

module.exports = R3IntegrationModel
