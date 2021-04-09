const redis = require('redis')
const config = require('config')
const intel = require('intel')

const log = intel.getLogger('ACCESS_TEST.DB_UTILS')
let mainDb = null
let configDb = null

class DbUtils {

  static setupDb() {
    mainDb = redis.createClient(config.redis_main)
    mainDb.on('error', err => log.error(`Redis main error: ${err}`))
    configDb = redis.createClient(config.redis_config)
    configDb.on('error', err => log.error(`Redis config error: ${err}`))
  }

  static releaseDb() {
    mainDb.quit()
    configDb.quit()
  }

  static readUser(login) {
    return new Promise((resolve, reject) => {
      mainDb.hgetall(`auth_user:${login}`, (err, res) => {
        if (err) { reject(new Error(`Error reading admin user: ${err}`)) }
        else { resolve(res) }
      })
    })
  }

  static writeUser(user) {
    return new Promise((resolve, reject) => {
      const multi = mainDb.multi()

      multi.rpush('auth_users_all', user.login)
      multi.hmset(`auth_user:${user.login}`, user)

      multi.exec(err => {
        if (err) { reject(new Error(`Error writing ${user.login}: ${err}`)) }
        else { resolve() }
      })
    })
  }

  static writeDevice(device) {
    return new Promise((resolve, reject) => {
      const dev = { ...device }
      const subs = dev.subdevices
      delete dev.subdevices
      const multi = configDb.multi()

      multi.hmset(`device:${dev.uuid}`, dev)
      multi.set(`device_search:${config.serial}:${dev.address}`, dev.uuid)
      subs.forEach(sub => {
        multi.hmset(`device_subdev:${dev.uuid}:${sub.address}`, sub)
      })

      multi.exec(err => {
        if (err) { reject(`Error recording device to db: ${err.message}`) }
        else (resolve())
      })
    })
  }
}

module.exports = DbUtils