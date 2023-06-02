/**
 * Image model module
 * @module nosql/image
 * @see ImageModel
 */

const config = require('config')
const intel = require('intel')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')
const Util = require(path.join(__dirname, './util'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))

const log = intel.getLogger('REST.MODEL.IMAGE')
// TODO: сделать пути относительными
const imagesPath = config.images_path || path.join(process.cwd(), './images')
const db = dbManager.createConnection(config.redis_main, log)

// Create images directory if it does not exist
log.info(`Using images directory ${imagesPath}`)
fs.mkdir(imagesPath, { recursive: true }, err => {
  if (err) { log.error(`Error creating images directory: ${err.message}`) }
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
    * Audit object type
    * @type {string}
    * @readonly
    */
   static get TYPE() { return 'images' }

   /**
    * Models list key in db
    * @type {string}
    */
   static get LIST_KEY() { return 'staff_all' }

   /**
    * Images files directory
    * @type {string}
    */
   static get IMAGES_FILES_DIR() { return imagesPath }

   /**
    * Get all images UUIDs
    * @return {Promise<string[]>} - images UUIDs list
    */
   static async readAllIds() {
     const staffUuids = await Util.readModelList(db, 'staff_all')
     const visitorsUuids = await Util.readModelList(db, 'visitors_all')

     return [...staffUuids, ...visitorsUuids]
   }

   /**
    * Read list of images
    * @param  {string[]} images - images UUIDs list
    * @return {Promise<ImageModel[]>}       promise with read models array
    */
   static async readList(images) {
     let models = await Util.readModels(db, images.map(uuid => `image:${uuid}`), ImageModel, 'image')
     models = models.filter(model => model !== null)

     await Promise.all(models.map(model => {
       if (model.image_data) { return }
       return model.readImage()
     }))

     return models
   }

  /**
   * Find and read image in db by UUID
   * @param  {string} uuid - image UUID
   * @return {Promise<ImageModel>}      promise with image model
   */
  static async findById(uuid) {
    const model = await new Promise((resolve, reject) => {
      db.hgetall(`image:${uuid}`, (err, res) => {
        if (err) { return reject(new Error(`Error getting image data from db: ${err}`)) }
        if (!res) { return reject(new RequestError(404, `Image ${uuid} does not exist`)) }
        resolve(new ImageModel(res))
      })
    }).catch(e => e)

    if (model instanceof Error) {
      return Promise.reject(model)
    }

    if (!model.image_data) { await model.readImage() }

    return model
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
        if (res === null) { return resolve(0) }
        const revision = Number.parseInt(res, 10)
        if (isNaN(revision)) { return reject(new Error(`Bad image data revision id: ${res}`)) }
        resolve(revision)
      })
    })
  }

  /**
   * Update image data
   * @param  {string} uuid       - image UUID
   * @param  {string} image_data - image encoded in Base64
   * @return {Promise<boolean>}            promise with flag indicating if image was actually modified
   */
  static async updateData(uuid, image_data) {
    const sha = LuaLoader.getScriptSha('image/update.lua')
    if (!sha) { throw new Error(`'image/update.lua' sha1 was not found`) }

    const meta = await new Promise((resolve, reject) => {
      db.hmget(`image:${uuid}`, 'path', 'rev_id', 'hash', (err, res) => {
        if (err) { return reject(new Error(`Error getting image data from db: ${err}`)) }
        resolve(res)
      })
    })
    const oldPath = meta[0]
    const rev_id = Number.parseInt(meta[1], 10) + 1
    const oldHash = meta[2]
    const newPath = ImageModel.generateImagePath(uuid)
    const newHash = crypto.createHash('sha256').update(image_data).digest('hex')

    // If image is the same, skip updating it
    if (oldHash === newHash) {
      log.debug(`New image data is the same as old for ${uuid}, skipping rewriting data`)
      return false
    }

    if (oldPath && oldPath !== newPath) {
      log.debug(`Removing old image file: ${oldPath}`)
      await ImageModel.removeImageFile(oldPath)
    }

    const ok = await new Promise((resolve, reject) => {
      db.evalsha(sha, 2, uuid, rev_id, newPath, newHash, (err, res) => {
        if (err) { return reject(new Error(`Error updating image ${uuid}: ${err}`)) }
        resolve(res)
      })
    })

    if (!ok) {
      throw new RequestError(404, `Image ${uuid} does not exist`)
    }

    const model = new ImageModel({ uuid, image_data, path: newPath })
    await model.writeImage()

    replicator.replicate('image/update.lua', [uuid, rev_id], [newPath, newHash, image_data])
      .catch(err => log.error(`Error replicating 'image/update.lua': ${err.message}`))

    return true
  }

  /**
   * Delete image from db and disk
   * @param  {string} uuid - image UUID
   * @return {Promise}      empty promise
   */
  static async deleteById(uuid, skipReplica = false) {
    const sha = LuaLoader.getScriptSha('image/delete.lua')
    if (!sha) { throw new Error(`'image/delete.lua' sha1 was not found`) }

    const path = await new Promise((resolve, reject) => {
      db.hget(`image:${uuid}`, 'path', (err, res) => {
        if (err) { return reject(new Error(`Error getting image path from db: ${path}`)) }
        resolve(res)
      })
    })

    if (path) { await ImageModel.removeImageFile(path) }

    return new Promise((resolve, reject) => {
      db.evalsha(sha, 1, uuid, (err, res) => {
        if (err) { reject(new Error(`Error deleting image data from db: ${err}`)); return }
        if (res === null) { reject(new RequestError(404, `Image ${uuid} does not exist`)); return }
        if (!skipReplica) {
          replicator.replicate('image/delete.lua', [uuid], [])
            .catch(err => log.error(`Error replicating 'image/delete.lua': ${err.message}`))
        }
        resolve()
      })
    })
  }

  /**
   * Remove image file from disk (unlink)
   * @param  {string} path - image file path
   * @return {Promise} empty promise
   */
  static async removeImageFile(path) {
    // Skip unlink if file does not exist, otherwise ulink will throw an error
    const exists = await new Promise(resolve => {
      fs.access(path, fs.constants.F_OK, err => {
        if (err) { resolve(false) }
        else { resolve(true) }
      })
    })
    if (!exists) { return }

    return new Promise((resolve, reject) => {
      fs.unlink(path, err => {
        if (err) { return reject(new Error(`Error removing image: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Generate image file path
   * @param  {string} uuid - image UUID
   * @return {string}      image file path according to configuration
   */
  static generateImagePath(uuid) {
    return imagesPath + `/${uuid}.img`
  }

  /**
   * Create new ImageModel instance
   * @param {ImageModel.ImageParameters} data - image data
   */
  constructor(data) {
    this.data_ = data
    this.path_ = this.data_.path || ''
    delete this.data_.path
    delete this.data_.hash
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get image_data() { return this.data_.image_data }

  /** @type {string} */
  get image_data_raw() { return this.data_.image_data.replace(/^data:image\/[a-z]+;base64,/, "") }

  /** @type {string} */
  get path() { return this.path_ }

  /** @type {string} */
  set image_data(value) { this.data_.image_data = value }

  /** @type {string} */
  set path(value) { this.path_ = value }

  /** @type {number|string|undefined} */
  get rev_id() { return this.data_.rev_id }

  /**
   * Set image data replication revision
   * @param {number|string} revision - image revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset('image:' + this.uuid, 'rev_id', revision, err => {
        if (err) { return reject(new Error(`Error setting revision to image ${this.uuid}: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Create image record in data base
   * @return {Promise} empty promise
   */
  async create() {
    const sha = LuaLoader.getScriptSha('image/create.lua')
    if (!sha) { throw new Error(`'image/create.lua' sha1 was not found`) }

    this.path = ImageModel.generateImagePath(this.uuid)
    const hash = crypto.createHash('sha256').update(this.image_data).digest('hex')

    const res = await new Promise((resolve, reject) => {
      db.evalsha(sha, 1, this.uuid, this.path, hash, (err, res) => {
        if (err) { return reject(new Error(`Error creating image ${this.uuid}: ${err}`)) }
        resolve(res)
      })
    })

    if (!res) {
      throw new RequestError(409, `Image ${this.uuid} already exists`)
    }

    if (Array.isArray(res) && res[0] === 'error') {
      throw new RequestError(400, res[1])
    }

    try {
      await this.writeImage()
    } catch (err) {
      log.error(err.message)
      await ImageModel.deleteById(this.uuid)
      throw err
    }

    replicator.replicate('image/create.lua', [this.uuid], [this.path, hash, this.image_data])
      .catch(err => log.error(`Error replicating 'image/create.lua': ${err.message}`))
  }

  /**
   *
   * @returns {Promise<void>}
   */
  async update(data) {
    await ImageModel.updateData(this.uuid, data.image_data)
  }

  /**
   * Write image on disk
   * @return {Promise} empty promise
   */
  writeImage() {
    return new Promise((resolve, reject) => {
      fs.writeFile(this.path, this.image_data, err => {
        if (err) { return reject(new Error(`Error writing image on disk: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Read image from disk
   * @return {Promise} empty promise
   */
  readImage() {
    return new Promise((resolve, reject) => {
      fs.readFile(this.path, 'utf-8', (err, data) => {
        if (err) { return reject(new Error(`Error reading image from disk: ${err.message}`)) }
        this.image_data = data.toString()
        resolve()
      })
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
