/**
 * Direcotry model module
 * @module nosql/drectory
 * @see DirectoryModel
 */

const redis = require('redis')
const config = require('config')
const intel = require('intel')
const path = require('path')
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const Util = require(path.join(__dirname, './util'))
const replicator = require(path.join(__dirname, '../util/replicator'))

const log = intel.getLogger('REST.MODEL.DIRECTORY')
const db = redis.createClient(config.redis_main)
db.on('error', err => { log.error(`Redis main db error: ${err}`) })

process.on('SkdClose', () => {
  db.quit()
})

/**
 * @class DirectoryModel represents directory in database
 * @alias DirectoryModel
 */
class DirectoryModel {

  /**
   * @typedef DirectoryModel.DirParameters
   * @type {Object}
   * @property {String} name - direcotory name
   * @property {String} values_type - directory values type
   * @property {String[]} values - array of direcotry values
   */

  /**
   * Audit events object type
   * @type {string}
   * @readonly
   */
  static get TYPE() { return 'directories' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'directories_all' }

  /**
   * Get all direcrories
   * @return {Promise<string[]>} - directories list
   */
  static readAllIds() {
    return Util.readModelList(db, 'directories_all')
  }

  /**
   * Read list of directories
   * @param  {string[]} names - directories names list
   * @return {Promise<DirecotryModel[]>}       promise with read models array
   */
  static async readList(names) {
    const dirs = await Util.readModels(db, names.map(name => `directory:${name}`), DirectoryModel, 'direcotry')
    await Promise.all(dirs.map(dir => dir.readValues()))
    return dirs
  }

  /**
   * Read all directories from database
   * @return {Promise<DirecotryModel[]>} promise with array of read directories
   */
  static async readAll() {
    const dirs = await Util.listModels(db, 'directories_all', 'directory:', DirectoryModel, 'directory')
    await Promise.all(dirs.map(dir => dir.readValues()))
    return dirs
  }

  /**
   * Find directory by it's name
   * @param  {String}  name - directory name
   * @return {Promise<DirecotryModel|null>}      promise with found directory or null
   */
  static async findByName(name) {
    const dir = await Util.readModel(db, `directory:${name}`, DirectoryModel, 'directory')
    if (!dir) { return null }
    await dir.readValues()
    return dir
  }

  /**
   * Find and delete directory by it's name
   * @param  {String} name - directory name
   * @return {Promise}      empty promise
   */
  static deleteByName(name) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('directory/delete.lua')
      if (sha) {
        db.evalsha(sha, 1, name, (err, res) => {
          if (err) { reject(new Error(`Error deleting directory "${name}": ${err}`)); return }

          if (res === 'ok') {
            replicator.replicate('directory/delete.lua', [name], [])
              .catch(err => log.error(`Error replicating 'directory/delete.lua': ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(404, `Directory "${name}" does not exists`))
          }
        })
      } else {
        reject(new Error(`'directory/delete.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Create new DirecotryModel instance from directory data
   * @param {DirectoryModel.DirParameters} data - directory data
   */
  constructor(data) {
    this.data_ = data
    if (this.data_.values && this.data_.value_type === 'integer') {
      this.data_.values = this.data_.values.map(value => parseInt(value, 10))
    }
  }

  /** @type {String} */
  get name() { return this.data_.name }

  /** @type {String} */
  get value_type() { return this.data_.value_type }

  /** @type {String[]|Number[]} */
  get values() { return this.data_.values }

  /** @type {number|string|undefined} */
  get rev_id() { return this.data_.rev_id }

  /**
   * Set directory data replication revision
   * @param {number|string} revision - directory revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset('directory:' + this.name, 'rev_id', revision, err => {
        if (err) { return reject(new Error(`Error setting revision to directory ${this.name}: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Create new directory. Throws error if directory with specified name already exists
   * @returns {Promise} empty promise if creation succedes
   */
  create() {
    return new Promise((resolve, reject) => {
      if (this.value_type !== 'string' && this.values.find(value => Number.isNaN(value) || value == null) !== undefined) {
        reject(new RequestError(400, `One or fiew values from directory ${this.name} are not numbers`))
      }

      const sha = LuaLoader.getScriptSha('directory/create.lua')
      if (sha) {
        const dataStr = JSON.stringify(this.data_)
        db.evalsha(sha, 1, this.name, JSON.stringify(this.data_), (err, res) => {
          if (err) { reject(new Error(`Error creating directory "${this.name}": ${err}`)); return }
          if (res) {
            replicator.replicate('directory/create.lua', [this.name], [dataStr])
              .catch(err => log.error(`Error replicating 'directory/create.lua': ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(409, `Directory "${this.name}" already exists`))
          }
        })
      } else {
        reject(new Error(`'directory/create.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Update directory with new data
   * @param  {DirectoryModel.DirParameters} data - new data
   * @return {Promise}      empty promise
   */
  update(data) {
    const oldName = this.name
    data.rev_id = parseInt(this.data_.rev_id, 10) + 1
    this.data_ = data
    if (this.data_.value_type === 'integer') {
      this.data_.values = this.data_.values.map(value => parseInt(value, 10))
    }

    return new Promise((resolve, reject) => {
      if (this.value_type !== 'string' && this.values.find(value => Number.isNaN(value) || value == null) !== undefined) {
        reject(new RequestError(400, `One or fiew values from directory "${this.name}" are not numbers`))
        return
      }

      const sha = LuaLoader.getScriptSha('directory/update.lua')
      if (sha) {
        const dataStr = JSON.stringify(this.data_)
        db.evalsha(sha, 1, oldName, dataStr, (err, res) => {
          if (err) { reject(new Error(`Error updating directory "${oldName}": ${err}`)); return }
          if (res === 'ok') {
            replicator.replicate('directory/update.lua', [oldName], [dataStr])
              .catch(err => log.error(`Error replicating 'directory/update.lua': ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(404, `Directory "${oldName}" does not exists`))
          }
        })
      } else {
        reject(new Error(`'directory/update.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Read directory values from db
   * @return {Promise} empty promise
   */
  readValues() {
    return new Promise((resolve, reject) => {
      db.lrange(`directory_values:${this.name}`, 0, -1, (err, results) => {
        if (err) { reject(new Error(`Error reading directory ${this.name} values: ${err}`)); return }

        this.data_.values = results
        resolve()
      })
    })
  }

  /**
   * Get JSON representation of directory data
   * @return {Object} directory as JSON object
   */
  json() {
    delete this.data_.rev_id
    return this.data_
  }

}

module.exports = DirectoryModel
