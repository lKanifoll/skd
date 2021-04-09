const redis = require('redis')
const config = require('config')
const intel = require('intel')

const log = intel.getLogger('ACCESS_TEST.DB_UTILS')
let mainDb = null

class DbUtils {

  static setupDb() {
    mainDb = redis.createClient(config.redis_main)
    mainDb.on('error', err => log.error(`Redis error: ${err}`))
  }

  static releaseDb() {
    mainDb.quit()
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
}

module.exports = DbUtils