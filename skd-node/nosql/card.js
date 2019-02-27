/**
 * Card model module
 * @module nosql/card
 * @see CardModel
 */

const redis = require('redis')
const intel = require('intel')
const path = require('path')
const config = require('config')
const Util = require(path.join(__dirname, './util'))

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('REST.MODEL.CARD')

db.on('error', err => log.error(`Redis error: ${err}`))

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
})

/**
 * Class CardModel represents card in database
 * @alias CardModel
 */
class CardModel {
  /**
   * @typedef CardModel.CardParameters
   * @type {Object}
   * @property {number} code - card code (primary key)
   * @property {number} privilege - card privilege level
   * @property {string} user_uuid - user (staff: {@link module:nosql/staff~StaffModel StaffModel}
   *                                or visitor: {@link module:nosql/visitor~VisitorModel VisitorModel})
   *                                UUID to whom card attached or empty string
   * @property {string} comment - card optional description
   */

  /**
   * Audit events object type
   * @type {string}
   * @readonly
   */
  static get TYPE() { return 'cards' }

  /**
  * @brief Get all cards from database
  * @details Scan for cards:*, then get fields for every card
  * @returns {Promise<CardModel[]>} promise with array of cards
  */
  static readAll() {
    return Util.listModels(db, 'cards_all', 'card:', CardModel, 'card')
  }

  /**
   * Find card by it's code
   * @param  {number} code card code
   * @returns {Promise<CardModel|null>} promise with instance of CardModel or error
   */
  static findById(code) {
    return Util.readModel(db, `card:${code}`, CardModel, 'card')
  }

  /**
   * Check cards with supplied codes exist in data base
   * @param  {Nunber[]} codes - card codes to check
   * @return {Promise<boolean>}       promise with true if all cards exist, false otherwise
   */
  static checkAllExist(codes) {
    const multi = db.multi()
    codes.forEach(code => {
      multi.exists(`card:${code}`, err => {
        if (err) { log.error(`Error checking card ${code} for existance: ${err}`) }
      })
    })

    return new Promise(resolve => {
      multi.exec((err, results) => {
        if (err) { reject(new Error(`Error checking cards for existance: ${err}`)); return }

        let exist = true
        for (let res of results) {
          if (res instanceof redis.RedisError) {
            reject(new Error(`Error checking cards for existance: ${res}`))
            return
          }
          if (res === 0) {
            exist = false
            break
          }
        }

        resolve(exist)
      })
    })
  }

  /**
   * Create new CardModel instance from raw card parameters
   * @param {CardModel.CardParameters} options - raw card parameters
   */
  constructor(options) {
    this.data_ = options
    this.data_.code = parseInt(this.data_.code)
    this.data_.privilege = parseInt(this.data_.privilege)
    if (!this.data_.user_uuid) { this.data_.user_uuid = '' }
    if (!this.data_.comment) { this.data_.comment = '' }
    this.privilegeModified_ = false
  }

  /** @type {number} */
  get code() { return this.data_.code }
  /** @type {number} */
  get privilege() { return this.data_.privilege }
  /**
   * @type {string}
   * @see StaffModel
   */
  get user_uuid() { return this.data_.user_uuid }
  /** @type {string} */
  get comment() { return this.data_.comment }

  get privilege_modified() { return this.privilegeModified_ }

  /**
   * Create new card. Throws error if card with specified code already exists
   * @return {Promise}  - empty promise on success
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

    // Add to cards list
    const multi = db.multi()
    multi.rpush('cards_all', this.code, err => {
      if (err) { log.error(`Error adding card ${this.code} to cards list: ${err}`) }
    })
    return this.record(multi)
  }

  /**
   * Record card data to data base
   * @param {Object} [multi] - redis multi object
   * @returns {Promise} empty promise or error
   */
  record(multi) {
    if (!multi) {
      multi = db.multi()
    }

    multi.hmset(`card:${this.code}`, this.data_, err => {
      if (err) { log.error(`Error writing card ${this.code} data: ${err}`) }
    })

    return new Promise((resolve, reject) => {
      multi.exec((err, results) => {
        if (err) { reject(new Error(`Error writing card ${this.code} to db: ${err}`)); return }

        for (let res of results) {
          if (res instanceof redis.RedisError) {
            reject(new Error(`Error writing card ${this.code} to db: ${res}`))
            return
          }
        }

        resolve()
      })
    })
  }

  /**
   * Update card parameters
   * @param {CardModel.CardParameters} data - raw card parameters
   * @returns {Promise} empty promise or error
   */
  update(data) {
    this.privilegeModified_ = this.data_.privilege !== data.privilege
    this.data_ = data
    return this.record()
  }

  /**
   * Delete card from database
   * @returns {Promise} empty promise or error
   */
  delete() {
    return new Promise((resolve, reject) => {
      const multi = db.multi()
      multi.lrem(`cards_all`, 1, this.code, err => {
        if (err) { log.error(`Error removing card ${code} from cards list: ${err}`) }
      })
      if (this.user_uuid !== '') {
        multi.hdel(`staff:${this.user_uuid}`, `card:${this.data_.code}`, err => {
          if (err) { log.error(`Error removing staff card attachment card:${this.data_.code}: ${err}`) }
        })
      }
      multi.del(`card:${this.data_.code}`, err => {
        if (err) { log.error(`Error deleting key card:${this.data_.code}: ${err}`) }
      })
      multi.exec((err, results) => {
        if (err) {
          reject(new Error(`Error deleting card:${this.data_.code}: ${err}`))
        } else {
          for (let res of results) {
            if (res instanceof redis.RedisError) {
              reject(new Error(`Error deleting card:${this.data_.code}: ${res}`))
              return
            }
          }
          resolve()
        }
      })
    })
  }

  /**
   * Get card model internal data as json
   * @returns {CardModel.CardParameters} card data
   */
  json() {
    return this.data_
  }
}

module.exports = CardModel
