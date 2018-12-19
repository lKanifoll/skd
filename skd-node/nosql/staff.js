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

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('SERVER.MODEL.STAFF')

db.on('error', err => log.error(`Redis error: ${err}`))

/**
 * Test two arrays on equality
 * @private
 * @static
 * @param  {array}  cards1 - first array
 * @param  {array}  cards2 - second array
 * @returns {Boolean}        equal or not
 */
function isEqual(cards1, cards2) {
  if (cards1.length !== cards2.length) {
    return false
  }

  for (let i = 0; i < cards1.length; ++i) {
    if (cards1[i] !== cards2[i]) {
      return false
    }
  }

  return true
}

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
   * Get all staff from database.
   * Scans for staff, then gets fields for every employee in found staff
   * @returns {Promise<StaffModel[]>} promise with staff array
   */
  static readAll() {
    const cursor = '0'
    const staff = []
    return new Promise((resolve, reject) => {
      // Get all staff entries
      Util.scan(db, cursor, 'staff:*', staff, err => {
        if (err) {
          reject(new Error(`Error scanning db for staff: ${err}`))
        } else {
          resolve(staff)
        }
      })
    })
    // Get all fields for every staff entry
    .then(() => {
      return StaffModel.readStaffData(staff)
    })
  }

  /**
   * Find employee with specified UUID from staff
   * @param  {string} uuid - employee's UUID
   * @returns {Promise<StaffModel>}      found employee or null
   */
  static findById(uuid) {
    return new Promise((resolve, reject) => {
      db.hgetall(`staff:${uuid}`, (err, result) => {
        if (err) {
          const message = `Error getting employee #${uuid} from db: ${err}`
          log.error(`Error getting employee #${uuid} from db: ${err}`)
          reject(new Error(message))
        } else {
          if (result && result.length !== 0) {
            resolve(new StaffModel(result))
          } else {
            resolve(null)
          }
        }
      })
    })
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
  static search(options) {
    return new Promise((resolve, reject) => {
      let match = ''
      const staff = []

      // Setup scan match pattern
      if (options.department) {
        match = `dep_${options.department}*`
      } else {
        match = `sns_${options.surname}*`
        if (options.name) {
          match = `sns_${options.surname}_${options.name}*`
          if (options.second_name) {
            match = `sns_${options.surname}_${options.name}_${options.second_name}*`
          }
        }
      }

      // Scan with pattern
      Util.scan(db, '0', match, staff, (err, res) => {
        if (err) {
          reject(new Error(`Error scanning db: ${err}`))
        } else {
          resolve(res)
        }
      })
    })
    .then(search => {
      const multi = db.multi()
      search.forEach(found => {
        multi.get(found, err => {
          if (err) { log.error(`Error getting search key-value: ${err}`)}
        })
      })
      return new Promise((resolve, reject) => {
        multi.exec((err, result) => {
          if (err) {
            reject(new Error(`Error getting search uuids: ${err}`))
          } else {
            resolve(result)
          }
        })
      })
    }).then(uuids => {
      return StaffModel.readStaffData(uuids.map(uuid => { return `staff:${uuid}`}))
    })
  }

  /**
   * Read staff data from db for list of staff UUIDs
   * @private
   * @param  {string[]} staff - list of staff UUIDs
   * @return {Promise<StaffModel[]>}       promise with array of StaffModels or error
   */
  static readStaffData(staff) {
    const promises = []
    staff.forEach(employee => {
      promises.push(new Promise((resolve, reject) => {
        db.hgetall(employee, (err, result) => {
          if (err) {
            reject(new Error(`Error getting employee ${employee} from db: ${err}`))
          } else {
            resolve(new StaffModel(result))
          }
        })
      }))
    })

    return Promise.all(promises)
  }

  /**
   * Creates new employee from db data.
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

    Object.assign(this.data_, data)
    if (!data.cards) {
      this.data_.cards = []
      // Convert attached cards to cards array
      Object.keys(this.data_).forEach(key => {
        if(key.includes('card:')) {
          this.data_.cards.push(parseInt(this.data_[key]))
          delete this.data_[key]
        }
      })
    } else {
      this.data_.cards = data.cards.map(card => { return parseInt(card) })
    }
  }

  /**
   * @type {string}
   * @readonly
   */
  get uuid() { return this.data_.uuid }
  /** @type {string} */
  get name() { return this.data_.name }
  /** @type {string} */
  get department() { return this.data_.department }
  /** @type {string} */
  get department_search_key()  { return `dep_${this.department}_${this.uuid}` }
  /** @type {string} */
  get name_search_key() { return `sns_${this.data_.surname}_${this.data_.name}_${this.data_.second_name}_${this.uuid}` }

  /**
   * Array of attached cards codes
   * @type {number[]}
   * @see CardModel
   */
  get cards() { return this.data_.cards }

  /**
   * Write employee to database
   * @returns {Promise<StaffModel>} promise with this or error
   */
  create() {
    return new Promise((resolve, reject) => {
      // Check if exists
      db.exists(`staff:${this.uuid}`, (err, result) => {
        if (err) {
          reject(new Error(`Error checking employee for existance in db: ${err}`))
        } else {
          if (result === 0) {
            resolve()
          } else {
            const err = new Error(`Employee #${this.uuid} already exists`)
            err.status = 409
            reject(err)
          }
        }
      })
    }).then(() => {
      return this.record()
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
  update(data) {
    const update = new StaffModel(data)
    return new Promise(resolve => {
      if (update.name_search_key !== this.name_search_key ||
          update.department_search_key !== this.department_search_key ) {
        this.deleteSearchKeys().then(resolve())
      } else {
        resolve()
      }
    }).then(() => {
      if (isEqual(this.data_.cards, update.cards)) {
        return Promise.resolve()
      } else {
        return this.detachCards()
      }
    }).then(() => {
      this.data_ = update.json()
      return this.record()
    })
  }

  /**
   * Record employee data to database and update {@link module:nosql/card~CardModel} user_uuid field for
   * attached cards
   * @returns {Promise} empty promise or error
   */
  record() {
    const key = `staff:${this.uuid}`
    return new Promise((resolve, reject) => {
      const args = [key]
      Object.entries(this.data_).forEach(([key, value]) => {
        if (key === 'cards') {
          value.forEach(code => { args.push(`card:${code}`); args.push(`${code}`) })
        } else {
          args.push(key)
          args.push(value)
        }
      })
      const multi = db.multi()
        // Set employee data
        multi.hmset(args, err => {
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
        if (this.data_.cards) {
          this.data_.cards.forEach(card => {
            multi.hset(`card:${card}`, 'user_uuid', this.uuid, err => {
              if (err) {
                log.error(`Error attaching card to user: ${err}`)
              }
            })
          })
        }
        multi.exec((err, result) => {
          if (err) {
            reject(new Error(`Error executing multi commands: ${err}`))
          } else {
            let hasError = false
            result.forEach(item => {
              if (item instanceof redis.RedisError && !hasError) {
                hasError = true
                reject(new Error(`Error recording employee: ${item}`))
              }
            })
            if (!hasError) {
              resolve()
            }
          }
        })
    })
  }

  /**
   * Delete user from database
   * @returns {Promise} empty promise or error
   */
  delete() {
    return this.deleteSearchKeys()
      .then(() => {
        return this.detachCards()
      })
      .then(() => {
        return new Promise((resolve, reject) => {
          db.del(`staff:${this.uuid}`, err => {
            if (err) {
              reject(new Error(`Error deleting employee #${this.uuid}: ${err}`))
            } else {
              resolve()
            }
          })
        })
      })
  }

  /**
   * Delete employee search keys
   * @private
   * @returns {Promise} empty promise or error
   */
  deleteSearchKeys() {
    return new Promise((resolve, reject) => {
      db.multi()
        .del(this.name_search_key, (err) => {
          if (err) {
            log.error(`Error deleting search key ${this.name_search_key}: ${err}`)
          }
        })
        .del(this.department_search_key, (err) => {
          if (err) {
            log.error(`Error deleting search key ${this.department_search_key}: ${err}`)
          }
        })
        .exec(err => {
          if (err) {
            reject(new Error(`Error deleting search keys: ${err}`))
          } else {
            this.cards_ = []
            resolve()
          }
        })
    })
  }

  /**
   * Detach cards from employee
   * @private
   * @returns {Promise} empty promise or error
   */
  detachCards() {
    return new Promise((resolve, reject) => {
      if (this.data_.cards.length === 0) {
        resolve()
        return
      }
      const multi = db.multi()
      this.data_.cards.forEach(code => {
        multi.hdel(`staff:${this.uuid}`, `card:${code}`, err => {
          if (err) { log.error(`Error deleting card ${code}: ${err}`) }
        })
        multi.hset(`card:${code}`, 'user_uuid', '', err => {
          if (err) { log.error(`Error setting card ${code} user_uuid: ${err}`) }
        })
      })
      multi.exec(err => {
        if (err) {
          const message = `Error detaching employee cards: ${err}`
          log.error(message)
          reject(new Error(message))
        } else {
          resolve()
        }
      })
    })
  }

  /**
   * Get JSON representation of employee
   * @returns {StaffModel.StaffParameters} employee in JSON representation
   */
  json() {
    return this.data_
  }
}

module.exports = StaffModel
