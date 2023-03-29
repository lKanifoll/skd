/**
 * Access card model module
 * @module models/card
 * @see CardModel
 * @see StaffModel
 */

import m from 'mithril'
import { DateTime } from 'luxon'
import AuthService from '../services/auth'
import Util from '../utils/util'
import BasicModel from './basic-model'

let EXT_PRIVILEGES = []

/**
 * @class CardModel implementes access card
 * @extends BasicModel
 * @alias CardModel
 */
class CardModel extends BasicModel {
  /**
   * @typedef CardModel.CardParameters
   * @type {object}
   * @property {string} code             - card code
   * @property {number} privilege        - card access privilege
   * @property {boolean} disposable      - disposable card flag
   * @property {number} expire           - card expiration timestamp
   * @property {string} [comment]        - card description string
   * @property {string} user_uuid        - card user
   * @property {string[]} ext_privileges - extended privileges
   */

  /**
    * @typedef CardModel.SearchResults
    * @type {object}
    * @property {number} cursor      - next card id in cards list to continue search
    * @property {CardModel[]} cards  - found cards
    * @property {number} [count]     - overall search results count (if cursor was not specified e.g. first search)
    */

  /**
   * Model API base path
   * @readonly
   * @type {String}
   */
  static get API_PATH() { return '/api/v1/cards' }

  /**
   * Loading/searching page size
   * @type {number}
   */
  static get PAGE_SIZE() { return 15 }

  static get EXT_PRIVILEGES() { return EXT_PRIVILEGES }

  static loadDescriptions() {
    return this.getExtPrivileges()
  }

  /**
   * Load all cards from server. Loaded cards cached
   * @param  {number} id - page id to load
   * @return {Promise<CardModel[]>} promise with array of loaded cards or error
   */
  static loadPage(id, set_page_size = CardModel.PAGE_SIZE) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/cards',
        data: { page: id, page_size: set_page_size },
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(res => {
          resolve(res.map(card => new CardModel(card)))
        })
        .catch(err => { reject(err) })
    })
  }

  /**
   * Search for cards by substring of card code
   * @param  {string} query  - search query
   * @param  {number} [cursor] - search cursor
   * @return {Promise<CardModel.SearchResults>}        search results
   */
  static search(query, cursor, set_page_size = CardModel.PAGE_SIZE) {
    const req = { search_query: query, page_size: set_page_size }
    if (cursor) { req.cursor = cursor }

    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/cards/search',
        data: req,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => {
          if (data.cards.length) { data.cards = data.cards.map(card => new CardModel(card)) }
          resolve(data)
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Get extended privileges
   * @return {Promise<object[]>} extended privileges
   */
  static async getExtPrivileges() {
    EXT_PRIVILEGES = await this.getSubpath('/ext_privileges')
    return EXT_PRIVILEGES
  }

  /**
   * Get extended privileges
   * @return {Promise<object[]>} extended privileges
   */
  static async generateCode(format = 'qr') {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/cards/generate',
        data: { format },
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(({ code }) => {
          resolve(code)
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Get decimal code
   * @param  {string} data - import code data
   * @param  {string} format - import code data format
   * @return {string} card code
   */
  static get10Code(data, format) {
    if (typeof data !== 'string' || data === '') return null
    switch (format) {
      case '10':
        return String(BigInt(data))
      case '16':
      {
        const prefix = data.slice(0, 2).toLowerCase()
        return String(BigInt(`${prefix === '0x' ? '' : '0x'}${data}`))
      }
      case 'perco':
      {
        const nums = data.split('/')
        const res = BigInt(nums[0]) * BigInt(65536) + BigInt(nums[1])
        return String(res)
      }
      default: return null
    }
  }

  /**
   * Create new card model instance
   * @param {CardModel.CardParameters} [data = undefined] - card parameters
   */
  constructor(data = undefined) {
    super(data)
    this.checked_ = false
    this.deleted_ = false
    if (data) {
      this.data_.active_from = data.active_from || DateTime.local().minus({ years: 1, days: 1, months: 1 }).endOf('day').toMillis()
      this.data_.active_to = data.active_to || DateTime.local().minus({ years: 1, days: 1, months: 1 }).endOf('day').toMillis()
    } else {
      this.data_ = {
        code: '',
        privilege: 1,
        disposable: false,
        expire: DateTime.local().plus({ years: 5 }).endOf('day').toMillis(),
        comment: '',
        user_uuid: '',
        user_type: 'staff',
        active_from: DateTime.local().startOf('day').toMillis(),
        active_to: DateTime.local().plus({ years: 5 }).endOf('day').toMillis(),
        no_expire_delete: false,
        ext_privileges: []
      }
    }

    this.data_.ext_privileges = this.data_.ext_privileges || []
  }

  get id() { return this.data_.code }

  /** @type {number} */
  get code() { return this.data_.code }

  /** @type {number} */
  get privilege() { return this.data_.privilege }

  /** @type {boolean} */
  get disposable() { return this.data_.disposable }

  /** @type {number} */
  get expire() { return this.data_.expire }

  /** @type {number} */
  get active_from() { return this.data_.active_from }

  /** @type {number} */
  get active_to() { return this.data_.active_to }

  /** @type {string} */
  get active_from_string() { return DateTime.fromMillis(this.active_from).toFormat('dd.MM.yyyy') }

  /** @type {string} */
  get active_to_string() { return DateTime.fromMillis(this.active_to).toFormat('dd.MM.yyyy') }

  /** @type {string} */
  get format() { return this.data_.format }

  /** @type {number} */
  get no_expire_delete() { return this.data_.no_expire_delete }

  /** @type {string} */
  get comment() { return this.data_.comment }

  /** @type {string} */
  get user_uuid() { return this.data_.user_uuid }

  /** @type {string} */
  get user_type() { return this.data_.user_type }

  /** @type {string} */
  get description() {
    const desc = `${this.data_.code} уровень ${this.data_.privilege}`
    if (this.data_.comment && this.data_.comment !== '') {
      return `${desc}: ${this.data_.comment}`
    }

    return desc
  }

  /** @type {boolean} */
  get deleted() { return this.deleted_ }

  /** @type {boolean} */
  get checked() { return this.checked_ && !this.deleted_ }

  /** @type {string} */
  get expire_string() { return DateTime.fromMillis(this.expire).toFormat('до dd.MM.yyyy') }

  /** @type {string[]} */
  get ext_privileges() { return this.data_.ext_privileges }

  /** @type {boolean} */
  get valid() { return (this.code && typeof this.privilege === 'number') }

  /** @type {object} */
  get data() { return this.data_ }

  // TODO придумать другое название
  /** @type {object} */
  get formattedData() {
    const data = JSON.parse(JSON.stringify(this.data_))
    data.expire = DateTime.fromMillis(data.expire).toFormat('dd.MM.yyyy HH:mm:ss')
    data.ext_privileges = data.ext_privileges.length ? data.ext_privileges.join(',') : '""'
    return data
  }

  // Setters

  /** @type {string} */
  set user_uuid(value) { this.data_.user_uuid = value }

  /** @type {number} */
  set code(value) {
    if (typeof value !== 'number' && typeof value !== 'string') { this.data_.code = null } else { this.data_.code = value }
  }

  /** @type {number} */
  set privilege(value) {
    const privilege = Number.parseInt(value, 10)
    if (Number.isNaN(privilege)) { this.data_.privilege = null } else { this.data_.privilege = privilege }
  }

  /** @type {boolean} */
  set disposable(value) {
    if (typeof value !== 'boolean') {
      switch (value) {
        case 'false':
          this.data_.disposable = false
          break
        case 'true':
          this.data_.disposable = true
          break
        default:
          this.data_.disposable = 1
      }
    } else {
      this.data_.disposable = value
    }
  }

  /** @type {number} */
  set expire(value) {
    const expire = Number.parseInt(value, 10)
    if (Number.isNaN(expire)) { this.data_.expire = null } else { this.data_.expire = expire }
  }

  /** @type {number} */
  set active_from(value) { this.data_.active_from = value }

  /** @type {number} */
  set active_to(value) { this.data_.active_to = value }

  /** @type {string} */
  set format(value) { this.data_.format = value }

  /** @type {number} */
  set no_expire_delete(value) { this.data_.no_expire_delete = value }

  /** @type {string} */
  set comment(value) { this.data_.comment = value }

  /** @type {boolean} */
  set checked(value) { this.checked_ = value }

  /** @type {string[]} */
  set ext_privileges(value) {
    this.data_.ext_privileges = value || []
  }

  /**
   * Is card data valid
   * @return {Boolean} is card data valid
   */
  isValid() {
    return (this.code && this.privilege !== null)
  }

  /**
   * Add new card to system
   * @return {Promise<CardModel>} promise with this
   */
  async create() {
    await super.create()
    this.deleted_ = false
    return this
  }

  /**
   * Delete card from system
   * @return {Promise} empty promise
   */
  async delete() {
    await super.delete()
    this.deleted_ = true
  }
}

export default CardModel
