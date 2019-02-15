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
const AccessTokenModel = require(path.join(__dirname, './access-token'))
const CardModel = require(path.join(__dirname, './card'))
const RequestError = require(path.join(__dirname, '../util/request-error'))

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('REST.MODEL.STAFF')

db.on('error', err => log.error(`Redis error: ${err}`))

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
})

/**
 * Class StaffModel represents employee
 * @alias StaffModel
 */
class StaffModel {
  /**
   * @typedef StaffModel.StaffParameters
   * @type {Object}
   * @property {string} uuid
   * @property {string} name
   * @property {string} second_name
   * @property {string} department
   * @property {string} access_profile - employee access profile UUID
   * @property {number[]} cards - array of attached cards codes ({@link module:nosql/card})
   */

   /**
    * Audit events object type
    * @type {string}
    * @readonly
    */
   static get TYPE() { return 'staff' }

  /**
   * Get all staff from database.
   * Scans for staff, then gets fields for every employee in found staff
   * @returns {Promise<StaffModel[]>} promise with staff array
   */
  static async readAll() {
    const staff = await Util.listModels(db, 'staff_all', 'staff:', StaffModel, 'employee')
    const promises = staff.map(employee => {
      return employee.readAccessToken()
    })
    await Promise.all(promises)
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
   * Search for staff by parameters. If department specified in options,
   * then staff will be searched by department, otherwise staff will be searched by SNS
   * @param {Object} options             - search parameters
   * @param {string} options.surname     - employee surname prefix
   * @param {string} options.name        - employee name prefix
   * @param {string} options.second_name - employee second name prefix
   * @param {string} options.department  - employee
   * @return {Promise<StaffModel[]>}         promise with found StaffModel array or error
   */
  static async search(options) {
    let match = ''
    const staff = []

    // Setup scan match pattern
    if (options.department) {
      match = `staff_dep_*${options.department.toLocaleLowerCase()}*`
    } else {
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
    }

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
  }

  /**
   * Read access profile from db
   * @return {Promise} empty promise
   */
  async readAccessToken() {
    this.token_ = await Util.readModel(db, `token:${this.uuid}`, AccessTokenModel, 'access token')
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
  get department() { return this.data_.department }
  /** @type {string} */
  get department_search_key()  { return `staff_dep_${this.department.toLocaleLowerCase()}_${this.uuid}` }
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
  async create() {
    // Check if exists
    await new Promise((resolve, reject) => {
      db.exists(`staff:${this.uuid}`, (err, result) => {
        if (err) {
          reject(new Error(`Error checking employee for existance in db: ${err}`))
        } else {
          if (result === 0) {
            resolve()
          } else {
            const err = new RequestError(400, `Employee ${this.uuid} already exists`)
            reject(err)
          }
        }
      })
    })

    // Check cards for existance
    if (this.token_.cards.length) {
      const exist = await CardModel.checkAllExist(this.token_.cards)
      if (!exist) {
        throw new RequestError(400, `One or few of supplied cards do not exist!`)
      }
    }

    // Add to staff list
    const multi = db.multi()
    multi.rpush('staff_all', this.uuid, err => {
      if (err) { log.error(`Error adding employee ${this.uuid} to staff list: ${err}`) }
    })
    return this.record(multi)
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

    // Check cards for existance
    if (update.token.cards.length) {
      const exist = await CardModel.checkAllExist(update.token.cards)
      if (!exist) {
        throw new RequestError(400, `One or few of supplied cards do not exist!`)
      }
    }

    const multi = db.multi()
    if (update.name_search_key !== this.name_search_key ||
        update.department_search_key !== this.department_search_key ) {
      this.deleteSearchKeys(multi)
    }
    this.token_.update(update.token.json(), multi)
    for (let key in this.data_) {
      if (this.data_[key] !== update.data_[key]) {
        this.dataModified_ = true
        break
      }
    }
    this.data_ = update.data_

    return this.record(multi)
  }

  /**
   * Record employee data to database and update {@link module:nosql/card~CardModel} user_uuid field for
   * attached cards
   * @param {object} [multi] - redis multi object for using cammands packet
   * @returns {Promise} empty promise or error
   */
  record(multi) {
    if (!multi) {
      multi = db.multi()
    }
    return new Promise((resolve, reject) => {
        // Set employee data
        multi.hmset(`staff:${this.uuid}`, this.data_, err => {
          if(err) {
            log.error(`Error posting new employee to staff: ${err}`)
          } else {
            log.debug(`Successfully saved employee ${this.uuid}`)
          }
        })
        // Add name and deparment search entry
        multi.mset(this.name_search_key, this.uuid, this.department_search_key, this.uuid, err => {
          if (err) {
            log.error(`Error setting search entries for employee #${this.uuid}: ${err}`)
          } else {
            log.debug(`Successfully added new employee name and department search keys`)
          }
        })
        // Record token data
        this.token_.record(multi),
        multi.exec((err, result) => {
          if (err) {
            reject(new Error(`Error executing multi commands: ${err}`))
          } else {
            for (let res of result) {
              if (res instanceof redis.RedisError) {
                reject(new Error(`Error recording employee ${this.uuid} to db: ${res}`))
                return
              }
            }
            resolve()
          }
        })
    })
  }

  /**
   * Delete employee from database
   * @returns {Promise} empty promise or error
   */
  delete() {
    const multi = db.multi()
    this.deleteSearchKeys(multi)
    multi.lrem('staff_all', 1, this.uuid, err => {
      if (err) { log.error(`Error removing employee ${this.uuid} UUID from staff list: ${err}`) }
    })
    multi.del(`staff:${this.uuid}`, err => {
      if (err) { log.error(`Error deleting employee record ${this.uuid}: ${err}`) }
    })
    this.token_.delete(multi)

    return new Promise((resolve, reject) => {
      multi.exec((err, results) => {
        if (err) {
          reject(new Error(`Error deleting employee ${this.uuid}: ${err}`))
        } else {
          for (let res of results) {
            if (res instanceof redis.RedisError) {
              reject(new Error(`Error deleting employee ${this.uuid}: ${err}`))
              break;
            }
            resolve()
          }
        }
      })
    })
  }

  /**
   * Delete employee search keys
   * @private
   * @returns {Promise} empty promise or error
   */
  deleteSearchKeys(multi) {
    multi.del(this.name_search_key, (err) => {
      if (err) {
        log.error(`Error deleting search key ${this.name_search_key}: ${err}`)
      }
    })
    multi.del(this.department_search_key, (err) => {
      if (err) {
        log.error(`Error deleting search key ${this.department_search_key}: ${err}`)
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

    return ret
  }
}

module.exports = StaffModel
