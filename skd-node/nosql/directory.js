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

const log = intel.getLogger('REST.MODEL.DIRECTORY')
const replica = redis.createClient(config.redis_replica)
const db = redis.createClient(config.redis_main)
replica.on('error', err => { log.error(`Redis replica error: ${err}`) })
db.on('error', err => { log.error(`Redis main db error: ${err}`) })

process.on('SkdClose', () => {
  replica.quit()
  db.quit()
})

/**
 * @class DirectoryModel represents directory in database
 * @alias DirectoryModel
 */
class DirectoryModel {

  /**
   * Audit events object type
   * @type {string}
   * @readonly
   */
  static get TYPE() { return 'directories' }

  static async readAll() {
    const dirs = await Util.listModels(db, 'directories_all', 'directory:', DirectoryModel, 'directory')
    await Promise.all(dirs.map(dir => dir.readValues()))
    return dirs
  }

  static async findByName(name) {
    const dir = await Util.readModel(db, `directory:${name}`, DirectoryModel, 'directory')
    await dir.readValues()
    return dir
  }

  static deleteByName(name) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('directory/delete.lua')
      if (sha) {
        replica.evalsha(sha, 1, name, (err, res) => {
          if (err) { reject(new Error(`Error deleting directory "${name}": ${err}`)); return }

          if (res === 'ok') {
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

  constructor(data) {
    this.data_ = data
    if (this.data_.values && this.data_.value_type === 'integer') {
      this.data_.values = this.data_.values.map(value => parseInt(value))
    }
  }

  get name() { return this.data_.name }

  /**
   * Create new directory. Throws error if directory with specified name already exists
   * @returns {Promise} empty promise if creation succedes
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('directory/create.lua')
      if (sha) {
        replica.evalsha(sha, 1, this.name, JSON.stringify(this.data_), (err, res) => {
          if (err) { reject(new Error(`Error creating directory "${this.name}": ${err}`)); return }
          if (res) {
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

  update(data) {
    this.data_ = data
    if (this.data_.value_type === 'integer') {
      this.data_.values = this.data_.values.map(value => parseInt(value))
    }

    return new Pomise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('directory/update.lua')
      if (sha) {
        replica.evalsha(sha, 1, this.name, JSON.stringify(this.data_), (err, res) => {
          if (err) { reject(new Error(`Error updating directory "${this.name}": ${err}`)); return }
          if (res) {
            if (res === 'ok') {
              resolve()
            } else {
              reject(new RequestError(400, res[1]))
            }
          } else {
            reject(new RequestError(404, `Directory "${this.name}" does not exists`))
          }
        })
      } else {
        reject(new Error(`'directory/update.lua' sha1 was not found`))
      }
    })
  }

  readValues() {
    return new Promise((resolve, reject) => {
      db.lrange(`directory_values:${this.name}`, 0, -1, (err, results) => {
        if (err) { reject(new Error(`Error reading directory ${this.name} values: ${err}`)); return }

        this.data_.values = results
        if (this.data_.value_type === 'integer') {
          this.data_.values = this.data_.values.map(value => parseInt(value))
        }
        resolve()
      })
    })
  }

  json() {
    return this.data_
  }

}

module.exports = DirectoryModel
