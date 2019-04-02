const redis = require('redis')
const config = require('config')
const intel = require('intel')
const path = require('path')
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const RequestError = require(path.join(__dirname, '../util/request-error'))

const log = intel.getLogger('REST.MODEL.IMAGE')
const db = redis.createClient(config.redis_main)
const replica = redis.createClient(config.redis_replica)

db.on('error', err => { log.error(`Redis main db error: ${err.message}`) })
replica.on('error', err => { log.error(`Redis replica error: ${err.message}`) })

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
  replica.quit()
})

class ImageModel {
  static findById(uuid) {
    return new Promise((resolve, reject) => {
      db.hgetall(`image:${uuid}`, (err, res) => {
        if (err) { reject(new Error(`Error getting image data from db: ${err}`)); return }
        if (!res) { reject(new RequestError(404, `Image ${uuid} does not exist`))}

        resolve(new ImageModel(res))
      })
    })
  }

  constructor(data) {
    this.data_ = data
  }

  get uuid() { return this.data_.uuid }

  get image_data() { return this.data_.image_data }

  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('image/create.lua')
      if (sha) {
        replica.evalsha(sha, 1, this.uuid, this.image_data, (err, res) => {
          if (err) { reject(new Error(`Error creating image ${this.uuid}: ${err}`)); return }
          if (res) {
            resolve()
          } else {
            reject(new RequestError(409, `Image ${this.uuid} already exists`))
          }
        })
      } else {
        reject(new Error(`'image/create.lua' sha1 was not found`))
      }
    })
  }

  json() {
    return this.data_
  }
}

module.exports = ImageModel
