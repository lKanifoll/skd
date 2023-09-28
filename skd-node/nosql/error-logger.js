const intel = require('intel')
const config = require('config')
const dbManager = require('../util/redis-manager')

const log = intel.getLogger('REST.MODEL.ERROR_LOG')
const db = dbManager.createConnection(config.redis_main, log)

class ErrorLoggerModel {

  // Ограничение на количество хранимых логов
  static get MAX_RECORDS(){ return 1000 }

  static write(message){
    return new Promise((resolve, reject) => {

      message.includes('ERROR') && db.rpush('log:errors', message, (err) => {
        if (err) {
          reject(new Error(`Error saving error logs ${err.message} ${err.stack}`))
        } else {
          resolve()
        }
      })
    })
  }

  static clear (){
    return new Promise((resolve, reject) => {
      db.del('log:errors', err => {
        if (err) {
          reject(new Error(`Error clearing logs ${err.message} ${err.stack}`))
        } else {
          resolve()
        }
      })
    })
  }

  static getLogs () {
    return new Promise((resolve, reject) => {
       db.lrange('log:errors', 0, -1, (err, res) => {
        if (err) {
          reject(new Error(`Error saving log ${err.message} ${err.stack}`))
        } else {
          resolve(res)
        }
      })
    })
  }

  static async record(message){
    const logs = await this.getLogs().catch(err => {
      throw err
    })

    if(this.MAX_RECORDS <= logs.length){
      await this.clear().catch(err => {
        throw err
      })
    }

    await this.write(message).catch(err => {
      throw err
    })
  }
}

module.exports = ErrorLoggerModel
