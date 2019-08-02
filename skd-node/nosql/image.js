/**
 * Image model module
 * @module nosql/image
 * @see ImageModel
 */

const redis = require('redis')
const config = require('config')
const intel = require('intel')
const path = require('path')
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const replicator = require(path.join(__dirname, '../util/replicator'))

const log = intel.getLogger('REST.MODEL.IMAGE')
const db = redis.createClient(config.redis_main)

db.on('error', err => { log.error(`Redis main db error: ${err.message}`) })

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
})

/**
 * @class ImageModel implements image in data base
 * @alias ImageModel
 */
class ImageModel {
  /**
   * @typedef ImageModel.ImageParameters
   * @type {object}
   * @property {string} uuid       - image UUID
   * @property {string} image_data - image encoded in Base64
   */

  /**
   * Find and read image in db by UUID
   * @param  {string} uuid - image UUID
   * @return {Promise<ImageModel>}      promise with image model
   */
  static findById(uuid) {
    return new Promise((resolve, reject) => {
      db.hgetall(`image:${uuid}`, (err, res) => {
        if (err) { reject(new Error(`Error getting image data from db: ${err}`)); return }
        if (!res) { reject(new RequestError(404, `Image ${uuid} does not exist`))}
        resolve(new ImageModel(res))
      })
    })
  }

  /**
   * Delete specified image from db
   * @param  {string} uuid - image UUID
   * @return {Promise}      empty promise
   */
  static deleteById(uuid) {
    return new Promise((resolve, reject) => {
      db.del(`image:${uuid}`, (err, res) => {
        if (err) { reject(new Error(`Error deleting image from db: ${err}`)); return }
        if (res === 0) { reject(new RequestError(404, `Image ${uuid} does not exist`)); return }
        resolve()
      })
    })
  }

  /**
   * Read image revision id from db
   * @param  {string} uuid - image UUID
   * @return {Promise<number>}      promise with revision id
   */
  static readRevision(uuid) {
    return new Promise((resolve, reject) => {
      db.hget(`image:${uuid}`, 'rev_id', (err, res) => {
        if (err) { return reject(new Error(`Error loading image ${uuid} revision: ${err}`)) }
        if (res === null) { return reject(new RequestError(404, `Image ${uuid} does not exist`)) }
        const revision = parseInt(res, 10)
        if (isNaN(revision)) { return reject(new Error(`Bad image data revision id: ${res}`)) }
        resolve(revision)
      })
    })
  }

  /**
   * Update image data
   * @param  {string} uuid       - image UUID
   * @param  {string} image_data - image encoded in Base64
   * @return {Promise}            empty promise
   */
  static async updateData(uuid, image_data) {
    let rev_id = await ImageModel.readRevision(uuid)
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('image/update.lua')
      if (sha) {
        db.evalsha(sha, 1, uuid, image_data, rev_id, (err, res) => {
          if (err) { reject(new Error(`Error creating image ${uuid}: ${err}`)); return }
          if (res) {
            replicator.replicate('image/update.lua', [uuid], [image_data, rev_id])
              .catch(err => log.error(`Error replicating 'image/update.lua': ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(404, `Image ${uuid} does not exist`))
          }
        })
      } else {
        reject(new Error(`'image/update.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Create new ImageModel instance
   * @param {ImageModel.ImageParameters} data - image data
   */
  constructor(data) {
    this.data_ = data
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get image_data() { return this.data_.image_data }

  /**
   * Create image record in data base
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('image/create.lua')
      if (sha) {
        db.evalsha(sha, 1, this.uuid, this.image_data, (err, res) => {
          if (err) { reject(new Error(`Error creating image ${this.uuid}: ${err}`)); return }
          if (res) {
            replicator.replicate('image/create.lua', [this.uuid], [this.image_data])
              .catch(err => log.error(`Error replicating 'image/create.lua': ${err.message}`))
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

  /**
   * Get image data as JSON object
   * @return {object} image data JSON representation
   */
  json() {
    delete this.data_.rev_id
    return this.data_
  }
}

module.exports = ImageModel
