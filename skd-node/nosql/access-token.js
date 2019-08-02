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

const log = intel.getLogger('REST.MODEL.TOKEN')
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
          const code = parseInt(this.data_[key], 10)
          if (!isNaN(code)) { this.data_.cards.push(code) }
          delete this.data_[key]
        }
      })
    } else {
      this.data_.cards = data.cards.map(card => { return parseInt(card, 10) })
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
  /** @type {boolean} */
  get modified() { return this.modified_ }
  /** @type {number} */
  get rev_id() { return parseInt(this.data_.rev_id, 10) }

  /** @type {string} */
  set access_point(value) { this.data_.access_point = value }
  /** @type {string} */
  set access_profile(value) { this.data_.access_profile = value }
  /** @type {number} */
  set rev_id(value) { this.data_.rev_id = value }

  /**
   * Update token with new parameters
   * @param  {AccessTokenModel.AccessTokenParameters} data  - parameters to update from
   */
  update(data) {
    if (!Util.checkArraysEqual(this.cards, data.cards)) {
      this.modified_ = true
    }

    if (this.data_.access_point !== data.access_point || this.data_.access_profile !== data.access_profile) {
      this.modified_ = true
    }

    this.data_ = data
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
