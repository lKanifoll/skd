/**
 * Access token model module
 * @module nosql/access-token
 * @see AccessTokenModel
 */

const intel = require('intel')
const config = require('config')
const path = require('path')
const Util = require(path.join(__dirname, './util'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))

const log = intel.getLogger('REST.MODEL.TOKEN')
const db = dbManager.createConnection(config.redis_main, log)

const charFormatterMap = {
  'А':'A',
  'В':'B',
  'Е':'E',
  'К':'K',
  'М':'M',
  'Н':'H',
  'О':'O',
  'Р':'P',
  'С':'C',
  'Т':'T',
  'У':'Y',
  'Х':'X'
}

function charFormatterFunction(char) {
  const formattedChar = charFormatterMap[char]
  if (!formattedChar) { return char }
  else { return formattedChar }
}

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
   * @property {boolean}  banned         - banned profile in SKD
   * @property {string}   car_number     - car number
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

  static async checkHasCard(user_uuid, card_code) {
    return new Promise((resolve, reject) => {
      db.hget(`token:${user_uuid}`, `card:${card_code}`, (err, res) => {
        if (err) { reject(new Error(`Error check card from user ${user_uuid} to db: ${err}`)) }
        else { resolve(res) }
      })
    })
  }

  static carNumberFormatter(carNumber) {
    if (!carNumber) { return undefined }

    carNumber = carNumber.toUpperCase()

    function replaceAt(str, index, replacement) {
      return str.substr(0, index) + replacement + str.substr(index + 1);
    }

    for (let i=0; i<carNumber.length; i++) {
      carNumber = replaceAt(carNumber, i, charFormatterFunction(carNumber[i]))
    }

    return carNumber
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

    if ('banned' in this.data_) {
      this.data_.banned = !!this.data_.banned
    } else {
      this.data_.banned = false
    }

    this.data_.car_number = AccessTokenModel.carNumberFormatter(this.data_.car_number)

    if (!data.cards) {
      this.data_.cards = []
      // Convert attached cards to cards array
      Object.keys(this.data_).forEach(key => {
        if(key.includes('card:')) {
          this.data_.cards.push(this.data_[key])
          delete this.data_[key]
        }
      })
    }

    if (!data.access_profiles) {
      this.data_.access_profiles = []
      // Convert attached access profiles to profiles array
      Object.keys(this.data_).forEach(key => {
        // For old access profile
        if(key === 'access_profile'){
          this.data_.access_profiles.push(this.data_.access_profile)
          delete this.data_.access_profile
        }
        if(key.includes('access_profile:')) {
          this.data_.access_profiles.push(this.data_[key])
          delete this.data_[key]
        }
        })
      }
  }

  /**
   * @readonly
   * @type {string}
   */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get access_point() { return this.data_.access_point }
  /** @type {string[]} */
  get access_profiles() { return this.data_.access_profiles }
  /** @type {string[]} */
  get cards() { return this.data_.cards }
   /** @type {string} */
   get code() { return this.data_.code }
  /** @type {boolean} */
  get modified() { return this.modified_ }
  /** @type {number} */
  get rev_id() { return Number.parseInt(this.data_.rev_id, 10) }
  /** @type {string} */
  get pin() { return this.data_.pin }

  /** @type {string} */
  set access_point(value) { this.data_.access_point = value }
  /** @type {string} */
  set access_profile(value) { this.data_.access_profile = value }
  /** @type {number} */
  set rev_id(value) { this.data_.rev_id = value }
  /** @type {boolean} @param {boolean} value */
  set banned(value) { this.data_.banned = value }

  /**
   * Update token with new parameters
   * @param  {AccessTokenModel.AccessTokenParameters} data  - parameters to update from
   */
  update(data) {
    if (!Util.checkArraysEqual(this.cards, data.cards)) {
      this.modified_ = true
    }

    const toCheck = ['access_point', 'access_profile', 'pin', 'car_number', 'banned']
    this.modified_ = toCheck.some(key => this.data_[key] !== data[key])

    this.data_ = data
  }

  /**
   * Set data replication revision
   * @param {number|string} revision - access point revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset('token:' + this.uuid, 'rev_id', revision, err => {
        if (err) { return reject(new Error(`Error setting revision to access token ${this.uuid}: ${err.message}`)) }
        resolve()
      })
    })
  }

  /**
   * Get token JSON representation
   * @return {object} token as JSON object
   */
  json() {
    const ret = {}

    Object.keys(this.data_).forEach(key => ret[key] = this.data_[key])

    return ret
  }
}

module.exports = AccessTokenModel
