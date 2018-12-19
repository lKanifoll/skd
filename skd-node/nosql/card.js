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
const log = intel.getLogger('SERVER.MODEL.CARD')

db.on('error', err => log.error(`Redis error: ${err}`))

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
  * @brief Get all cards from database
  * @details Scan for cards:*, then get fields for every card
  * @returns {Promise<CardModel[]>} promise with array of cards
  */
  static readAll() {
    const cursor = '0'
    const cards = []
    return new Promise((resolve, reject) => {
      Util.scan(db, cursor, 'card:*', cards, err => {
        if (err) {
          reject(new Error(`Error scanning db for cards: ${err}`))
        } else {
          resolve(cards)
        }
      })
    }).then(() => {
      const promises = []
      cards.forEach(card => {
        promises.push(new Promise((resolve, reject) => {
          db.hgetall(card, (err, result) => {
            if (err) {
              reject(new Error(`Error getting card ${card} from db: ${err}`))
            } else {
              resolve(new CardModel(result))
            }
          })
        }))
      })

      return Promise.all(promises)
    })
  }

  /**
   * Find card by it's code
   * @param  {number} code card code
   * @returns {Promise<CardModel>} promise with instance of CardModel or error
   */
  static findById(code) {
    return new Promise((resolve, reject) => {
      db.hgetall(`card:${code}`, (err, result) => {
        if (err) {
          reject(new Error(`Error getting card ${code} from db: ${err}`))
        } else {
          if (result && result.length !== 0) {
            resolve(new CardModel(result))
          } else {
            resolve(null)
          }
        }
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
    if (!this.data_.user_uuid) {
      this.data_.user_uuid = ''
    }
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

  /**
   * Record card data to data base
   * @returns {Promise} empty promise or error
   */
  record() {
    return new Promise((resolve, reject) => {
      db.hmset([
        `card:${this.code}`,
        'code', this.code,
        'privilege', this.privilege,
        'user_uuid', this.user_uuid,
        'comment', this.comment
      ], (err) => {
        if (err) {
          reject(new Error(`Error writing card ${code}: ${err}`))
        } else {
          resolve()
        }
      })
    })
  }

  /**
   * Update card parameters
   * @param {CardModel.CardParameters} data - raw card parameters
   * @returns {Promise} empty promise or error
   */
  update(data) {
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
      if (this.user_uuid !== '') {
        multi.hdel(`staff:${this.user_uuid}`, `card:${this.data_.code}`, err => {
          if (err) { log.error(`Error removing staff card attachment card:${this.data_.code}: ${err}`) }
        })
      }
      multi.del(`card:${this.data_.code}`, err => {
        if (err) { log.error(`Error deleting key card:${this.data_.code}: ${err}`) }
      })
      multi.exec(err => {
        if (err) {
          reject(new Error(`Error deleting card:${this.data_.code}: ${err}`))
        } else {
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
