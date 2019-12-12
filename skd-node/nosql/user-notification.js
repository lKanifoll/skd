const redis = require('redis')
const intel = require('intel')
const config = require('config')
const path = require('path')
const Util = require(path.join(__dirname, './util'))
const LuaLoader = require(path.join(__dirname, '../../util/lua-loader'))

const log = ingel.getLogger('REST.MODEL.USER_NOTIFICATION')
const db = redis.createClient(config.redis_main)
db.on('error', err => log.error(`Redis error: ${err}`))

process.on('SkdClose', () => db.quit())

class UserNotificationModel {
  static readAll() {

  }

  constructor(data) {
    this.data_ = data
  }

  /**
   * Create new user defined notification in db. If notification already exists, returns 409 error
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('user-notification/create.lua')
      if (sha) {
        const dataStr = JSON.stringify(this.data_)
        db.evalsha(sha, 1, this.uuid, dataStr, (err, res) => {
          if (err) { reject(new Error(`Error creating user defined notification ${this.uuid}: ${err}`)); return }
          if (!res) { reject(new RequestError(409, `Schedule ${this.uuid} already exists`)); return }

          replicator.replicate('user-notification/create.lua', [this.uuid], [dataStr])
            .catch(err => log.error(`Error replicating 'user-notification/create.lua': ${err.message}`))
          resolve()
        })
      } else {
        reject(new Error(`'user-notification/create.lua' sha1 was not found`))
      }
    })
  }

  delete() {
    
  }

  /**
   * Get notification data as json object
   * @return {object} notification as JSON
   */
  json() {
    return this.data_
  }
}

module.exports = UserNotificationModel
