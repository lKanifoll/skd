const redis = require('redis')
const intel = require('intel')
const path = require('path')
const Util = require(path.join(__dirname, './util'))
const config = require('config')

const db = redis.createClient(config.redis)
const log = intel.getLogger('SERVER.MODEL.CARD')

db.on('error', err => log.error(`Redis error: ${err}`))

/**
 * @class CardModel
 * Represents card
 */
class CardModel {
  /**
  * @brief Get all cards from database
  * @details Scan for cards:*, then get fields for every card
  * @return {Promise<array<CardModel>>} promise with array of cards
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
   * @param  {integer} code card code
   * @return {Promise<CardModel>} promise with instance of CardModel or error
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
   * Create CardModel instance from card parameters:
   * {code: {integer}, privilege: {integer}, user_uuid: {string}, comment: {string}}
   * @param {CardModel} data card parameters
   */
  constructor(data) {
    this.data_ = data
    this.data_.code = parseInt(this.data_.code)
    this.data_.privilege = parseInt(this.data_.privilege)
    if (!this.data_.user_uuid) {
      this.data_.user_uuid = ''
    }
  }

  /**
   * @name Getters
   * @{
   */
  get code() { return this.data_.code }
  get privilege() { return this.data_.privilege }
  get user_uuid() { return this.data_.user_uuid }
  get comment() { return this.data_.comment }
  /**@}*/

  /**
   * Record card data to data base
   * @return {Promise<>} empty promise or error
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
   * Update card data
   * @param  {data} data card data update
   * @return {Promise<>} empty promise or error
   */
  update(data) {
    this.data_ = data
    return this.record()
  }

  /**
   * Delete card from database
   * @return {Promise<>} empty promise or error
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
   * @return {object} card data
   */
  json() {
    return this.data_
  }
}

module.exports = CardModel
