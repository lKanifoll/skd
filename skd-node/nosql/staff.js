/**
 * Staff model module
 * @module nosql/staff
 * @see module:nosql/staff
 * @see module:nosql/card
 */

const redis = require('redis')
const intel = require('intel')
const path = require('path')
const Util = require(path.join(__dirname, './util'))
const config = require('config')
const fs = require('fs')
const yaml = require('js-yaml')
const AccessTokenModel = require(path.join(__dirname, './access-token'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('REST.MODEL.STAFF')

db.on('error', err => log.error(`Redis error: ${err}`))

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
})

let props = {}
try {
  props = yaml.safeLoad(fs.readFileSync(path.join(__dirname, '../swagger/definitions/staff.yaml'), 'utf-8')).staff.properties
} catch(err) {
  log.error(`Error getting staff properties configuration: ${err.message}`)
}

/**
 * Class StaffModel represents employee
 * @alias StaffModel
 */
class StaffModel {
  /**
   * @typedef StaffModel.StaffParameters
   * @type {Object}
   * @property {String} uuid
   * @property {String} name
   * @property {String} second_name
   * @property {String} surname
   * @property {String} access_profile - employee access profile UUID
   * @property {Number[]} cards - array of attached cards codes ({@link module:nosql/card})
   */

   /**
    * Audit events object type
    * @type {String}
    * @readonly
    */
   static get TYPE() { return 'staff' }

   /**
    * Models list key in db
    * @type {string}
    */
   static get LIST_KEY() { return 'staff_all' }

   /**
    * Get staff count
    * @return {Promise<number>} promise with staff count
    */
   static count() {
     return Util.countModels(db, 'staff_all')
   }

   /**
    * Get all staff ids
    * @return {Promise<string[]>} - UUIDs list
    */
   static readAllIds() {
     return Util.readModelList(db, 'staff_all')
   }

  /**
   * Get all staff from database.
   * Scans for staff, then gets fields for every employee in found staff
   * @returns {Promise<StaffModel[]>} promise with staff array
   */
  static async readAll() {
    const staff = await Util.listModels(db, 'staff_all', 'staff:', StaffModel, 'employee')
    await Promise.all(staff.map(employee => employee.readAccessToken()))
    return staff
  }

  /**
   * Read staff list
   * @param  {string[]} staff - staff UUIDs list
   * @return {Promise<StaffModel[]>}       promise with read models array
   */
  static async readList(staff) {
    const models = await Util.readModels(db, staff.map(uuid => `staff:${uuid}`), StaffModel, 'employee')
    await Promise.all(models.map(employee => employee.readAccessToken()))
    return models
  }

  /**
   * Read page of employees of full staff list
   * @param  {number}  id   - page id
   * @param  {number}  size - page size
   * @return {Promise<StaffModel[]>}      promise with read models array
   */
  static async readPage(id, size) {
    const staff = await Util.readModelsPage(db, id, size, StaffModel.LIST_KEY, 'staff:', StaffModel, 'staff')
    await Promise.all(staff.map(employee => employee.readAccessToken()))
    return staff
  }

  /**
   * Find employee with specified UUID from staff
   * @param  {string} uuid - employee's UUID
   * @returns {Promise<StaffModel|null>}      found employee or null
   */
  static async findById(uuid) {
    const employee = await Util.readModel(db, `staff:${uuid}`, StaffModel, 'employee')
    if (employee) {
      await employee.readAccessToken()
      return employee
    } else {
      return null
    }
  }

  /**
   * Search for staff by SNS
   * @param {Object} options              - search parameters
   * @param {string} options.surname      - employee surname prefix
   * @param {string} options.name         - employee name prefix
   * @param {string} options.second_name  - employee second name prefix
   * @param {number} options.cursor       - search cursor
   * @param {page_size} options.page_size - search results page size
   * @return {Promise<StaffModel[]>}         promise with found StaffModel array or error
   */
  static async search(options) {
    let match = ''
    const staff = []

    // Setup scan match pattern
    let surname = '', name = '', secondName = ''
    if (options.surname) {
      surname = options.surname.toLocaleLowerCase()
    }
    if (options.name) {
      name = options.name.toLocaleLowerCase()
    }
    if (options.second_name) {
      secondName = options.second_name.toLocaleLowerCase()
    }
    match = `staff_sns_*${surname}*_*${name}*_*${secondName}*_*`

    const search = await new Promise((resolve, reject) => {
      // Scan with pattern
      Util.scan(db, '0', match, staff, (err, res) => {
        if (err) {
          reject(new Error(`Error scanning db: ${err}`))
        } else {
          resolve(res)
        }
      })
    })

    const multi = db.multi()
    search.forEach(found => {
      multi.get(found, err => {
        if (err) { log.error(`Error getting search key-value: ${err}`)}
      })
    })

    const uuids = await new Promise((resolve, reject) => {
      multi.exec((err, result) => {
        if (err) {
          reject(new Error(`Error getting search uuids: ${err}`))
        } else {
          resolve(result)
        }
      })
    })

    return StaffModel.readStaffData(uuids.map(uuid => { return `staff:${uuid}`}))
  }

  /**
   * Read staff data from db for list of staff UUIDs
   * @private
   * @param  {string[]} staff - list of staff:<UUID> keys
   * @return {Promise<StaffModel[]>}       promise with array of StaffModels or error
   */
  static async readStaffData(staff) {
    const read = await Util.readModels(db, staff, StaffModel, 'employee')

    const promises = read.map(employee => {
      return employee.readAccessToken().then(() => { return employee })
    })
    return Promise.all(promises)
  }

  /**
   * Creates new employee from db data. StaffParameters can have cards array
   * or multiple fields with keys card:<UUID>. In second case, card fields
   * converted to cards array
   * Converts attached cards ({@link CardModel}) to cards codes array
   * @param {StaffModel.StaffParameters} data - db data with key value pairs describing employee
   */
  constructor(data) {
    /**
     * Raw employee data
     * @type {StaffModel.StaffParameters}
     * @private
     */
    this.data_ = {}

    /**
     * Flag, indicating that data (not token) is modified
     * @type {boolean}
     */
    this.dataModified_ = false

    /**
     * Underlying access token
     * @type {AccessTokenModel}
     */
    this.token_ = null

    this.data_ = data
    if (data.cards) {
      this.token_ = new AccessTokenModel({
        uuid: data.uuid,
        access_point: data.access_point,
        access_profile: data.access_profile,
        cards: data.cards
      })
      delete this.data_['access_point']
      delete this.data_['access_profile']
      delete this.data_['cards']
    }

    Object.keys(this.data_).forEach(key => {
      const prop = props[key]
      if (prop && prop.type === 'integer') {
        this.data_[key] = parseInt(this.data_[key], 10)
      }
    })
  }

  /**
   * Set data replication revision
   * @param {number|string} revision - employee revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset('staff:' + this.uuid, 'rev_id', revision, err => {
        if (err) { return reject(new Error(`Error setting revision to employee ${this.uuid}: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Read access profile from db
   * @return {Promise} empty promise
   */
  async readAccessToken() {
    this.token_ = await Util.readModel(db, `token:${this.uuid}`, AccessTokenModel, 'access token')
    this.data_.rev_id = this.token_.rev_id
  }

  /**
   * @type {string}
   * @readonly
   */
  get uuid() { return this.data_.uuid }
  /** @type {string} */
  get name() { return this.data_.name }
  /** @type {string} */
  get full_name() { return `${this.data_.surname} ${this.data_.name} ${this.data_.second_name}` }
  /** @type {string} */
  get name_search_key() { return `staff_sns_${this.data_.surname.toLocaleLowerCase()}_${this.data_.name.toLocaleLowerCase()}_${this.data_.second_name.toLocaleLowerCase()}_${this.uuid}` }
  /** @type {boolean} */
  get data_modified() { return this.dataModified_ }
  /** @type {boolean} */
  get token_modified() { return this.token_.modified }

  /**
   * Access token
   * @type {AccessTokenModel}
   * @see AccessTokenModel
   */
  get token() { return this.token_ }

  /**
   * Create new employee in database. Returns error if employee already exists
   * @returns {Promise<StaffModel>} promise with this or error
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('staff/create.lua')
      if (sha) {
        const dataStr = JSON.stringify(this.data_)
        const tokenStr = JSON.stringify(this.token_.json())
        db.evalsha(sha, 2, this.uuid, this.name_search_key,
                        dataStr, tokenStr, (err, res) => {
          if (err) { reject(new Error(`Error creating employee ${this.uuid}: ${err}`)); return }
          if (res) {
            if (res === 'ok') {
              replicator.replicate('staff/create.lua', [this.uuid, this.name_search_key], [dataStr, tokenStr])
                .catch(err => log.error(`Error sending 'staff/create.lua' command for replication: ${err.message}`))
              resolve()
            } else {
              reject(new RequestError(400, res[1]))
            }
          } else {
            reject(new RequestError(409, `Employee ${this.uuid} already exists`))
          }
        })
      } else {
        reject(new Error(`'staff/create.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Check for existance id db
   * @returns {Promise<boolean>} promise with yes/no or error
   */
  exists() {
    return Promise((resolve, reject) => {
      db.exists(`staff:${this.uuid}`, (err, result) => {
        if (err) {
          reject(new Error(`Error checking employee for existance in db: ${err}`))
        } else {
          resolve(result === 1)
        }
      })
    })
  }

  /**
   * Update employee with data
   * @param  {StaffModel.StaffParameters} data - employee data
   * @returns {Promise} empty promise or error
   */
  async update(data) {
    const update = new StaffModel(data)

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('staff/update.lua')
      if (sha) {
        update.token_.rev_id = this.token_.rev_id + 1
        const tokenCardsStr = JSON.stringify(this.token_.cards)
        const tokenStr = JSON.stringify(update.token_.json())
        const updateStr = JSON.stringify(update.data_)

        db.evalsha(sha, 3, this.uuid, this.name_search_key,
                        update.name_search_key, tokenCardsStr,
                        updateStr, tokenStr, (err, res) => {
          if (err) { reject(new Error(`Error updating employee ${this.uuid}: ${err}`)); return }
          if (res) {
            if (res === 'ok') {
              this.token_.update(update.token_)
              // Check data was modified
              this.dataModified_ = Object.keys(update.data_).some(key => update.data_[key] !== this.data_[key])
              // Replicate
              replicator.replicate('staff/update.lua', [this.uuid, this.name_search_key, update.name_search_key], [tokenCardsStr, updateStr, tokenStr])
                .catch(err => log.error(`Error sending 'staff/update.lua' for replication: ${err.message}`))
              // Return success
              resolve()
            } else {
              reject(new RequestError(400, res[1]))
            }
          } else {
            reject(new RequestError(404, `Employee ${this.uuid} does not exists`))
          }
        })
      } else {
        reject(new Error(`'staff/update.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Delete employee from database
   * @returns {Promise} empty promise or error
   */
  delete() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('staff/delete.lua')
      if (sha) {
        db.evalsha(sha, 2, this.uuid, this.name_search_key, (err, res) => {
          if (err) { reject(new Error(`Error deleting employee ${this.uuid}: ${err}`)); return }
          if (res) {
            replicator.replicate('staff/delete.lua', [this.uuid, this.name_search_key], [])
              .catch(err => log.error(`Error sending 'staff/delete.lua' command for replication: ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(404, `Employee ${this.uuid} does not exist exists`))
          }
        })
      } else {
        reject(new Error(`'staff/delete.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Get JSON representation of employee
   * @returns {StaffModel.StaffParameters} employee in JSON representation
   */
  json() {
    const ret = {}

    Object.keys(this.data_).forEach(key => {
      ret[key] = this.data_[key]
    })

    const token = this.token_.json()
    Object.keys(token).forEach(key => {
      ret[key] = token[key]
    })

    delete ret.rev_id

    return ret
  }
}

module.exports = StaffModel
