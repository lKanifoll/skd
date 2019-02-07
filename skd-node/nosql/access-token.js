/**
 * Access token model module
 * @module nosql/access-token
 * @see AccessToken
 */

const redis = require('redis')
const intel = require('intel')
const config = require('config')
const path = require('path')
const Util = require(path.join(__dirname, './util'))

const log = intel.getLogger('SERVER.MODEL.TOKEN')
const db = redis.createClient(config.redis_main)

db.on('error', err => { log.error(`Redis error: ${err}`) })

// Sanely close redis connection
process.on('SkdClose', () => {
  db.quit()
})

/**
 * @class AccessTokenModel represents access token redis model
 * @alias AccessTokenModel
 */
class AccessTokenModel {
  /**
   * @typedef AccessTokenModel.AccessTokenParameters
   * @type {object}
   * @property {string}   uuid
   * @property {string}   access_point   - access point UUID
   * @property {string}   access_profile - access profile UUID
   * @property {number[]} cards          - array of cards codes
   */

   /**
    * Get access token with specified UUID
    * @param  {string} uuid
    * @return {Promise<AccessTokenModel>}      promise with found access token or null
    */
  static findById(uuid) {
    return Util.readModel(db, `token:${uuid}`, AccessTokenModel, 'access token')
  }

  static onCardDelete(uuid, code) {
    new Promise((resolve, reject) => {
      db.hdel(`token:${uuid}`, `card:${code}`, err => {
        if (err) {
          reject(new Error(`Error deleting card:${code} from token ${uuid}: ${err}`))
        } else {
          resolve()
        }
      })
    })
  }

  /**
   * Creates new access token model from db data or AccessTokenModel.AccessTokenParameters.
   * Db data containst card:<code> fields instead of cards array which then will be converted
   * to cards array
   * @param {object} data - token db data
   */
  constructor(data) {
    this.data_ = {}

    /**
     * Flag indicating if token was modified after update
     * @type {boolean}
     */
    this.modified_ = false

    this.data_ = data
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
   * @readonly
   * @type {string}
   */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get access_point() { return this.data_.access_point }
  /** @type {string} */
  get access_profile() { return this.data_.access_profile }
  /** @type {string[]} */
  get cards() { return this.data_.cards }

  get modified() { return this.modified_ }

  /** @type {string} */
  set access_point(value) { this.data_.access_point = value }
  /** @type {string} */
  set access_profile(value) { this.data_.access_profile = value }

  /**
   * Add token recording command to redis multi packet
   * @param  {object} multi - redis multi object
   */
  record(multi) {
    const args = [`token:${this.uuid}`]
    for (let key in this.data_) {
      if (key === 'cards') {
        this.data_[key].forEach(code => { args.push(`card:${code}`, `${code}`) })
      } else {
        args.push(key, this.data_[key])
      }
    }
    multi.hmset(args, err => {
      if (err) { log.error(`Error recording token data: ${err}`) }
    })
    if (this.data_.cards) {
      this.data_.cards.forEach(code => {
        multi.hset(`card:${code}`, 'user_uuid', this.uuid, err => {
          if (err) {
            log.error(`Error attaching card to user ${this.uuid}: ${err}`)
          }
        })
      })
    }
  }

  /**
   * Update token with new parameters
   * @param  {AccessTokenModel.AccessTokenParameters} data  - parameters to update from
   * @param  {object} multi - redis db multi object
   */
  update(data, multi) {
    if (!Util.checkArraysEqual(this.cards, data.cards)) {
      this.modified_ = true
      this.detachCards(multi)
    }

    if (this.data_.access_point !== data.access_point || this.data_.access_profile !== data.access_profile) {
      this.modified_ = true
    }

    this.data_ = data
  }

  /**
   * Detach cards from user
   * @private
   * @param {object} multi - redis db multi object
   * @returns {Promise} empty promise or error
   */
  detachCards(multi) {
    if (this.data_.cards.length === 0) {
      return
    }

    this.data_.cards.forEach(code => {
      multi.hdel(`token:${this.uuid}`, `card:${code}`, err => {
        if (err) { log.error(`Error deleting card:${code} from token: ${err}`) }
      })
      multi.hset(`card:${code}`, 'user_uuid', '', err => {
        if (err) { log.error(`Error setting card ${code} user_uuid: ${err}`) }
      })
    })
    this.data_.cards = []
  }

  /**
   * Delete token data from db
   * @param  {object} multi - redis multi object
   */
  delete(multi) {
    this.detachCards(multi)
    multi.del(`token:${this.uuid}`, err => {
      if (err) { log.error(`Error deleting token ${this.uuid} from db: ${err}`) }
    })
  }

  /**
   * Get token JSON representation
   * @return {object} token as JSON object
   */
  json() {
    return this.data_
  }

}

module.exports = AccessTokenModel
