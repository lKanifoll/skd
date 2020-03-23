const redis = require('redis')
const intel = require('intel')
const config = require('config')

const log = intel.getLogger('REST.MODEL.VERSION')
const db = redis.createClient(config.redis_private)

db.on('error', err => log.critical(`Redis error: ${err}`))

process.on('SkdClose', () => db.quit())

class VersionModel {
  static read() {
    return new Promise((resolve, reject) => {
      db.hgetall('version', (err, res) => {
        if (err) { return reject(new Error(`Error reading version info from db: ${err}`)) }
        resolve(res || { main: '0.0.0' })
      })
    })
  }
}

module.exports = VersionModel
