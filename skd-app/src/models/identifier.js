import m from 'mithril'
import { DateTime } from 'luxon'
import CardModel from './card'
import AuthService from '../services/auth'
import Util from '../utils/util'

export default class IdentifierModel extends CardModel {
  static get API_PATH() { return '/api/v1/identifiers' }

  constructor(data) {
    super(data)

    delete this.data_.expire
    if (data) {
      this.data_.code = data.code || ''
      this.data_.active_from = data.active_from || DateTime.local().startOf('day').toMillis()
      this.data_.active_to = data.active_to || DateTime.local().plus({ years: 5 }).endOf('day').toMillis()
      this.data_.no_expire_delete = data.no_expire_delete
      this.data_.comment = data.comment || ''
      this.data_.disposable = data.disposable || false
    } else {
      this.data_.active_from = DateTime.local().startOf('day').toMillis()
      this.data_.active_to = DateTime.local().plus({ years: 5 }).endOf('day').toMillis()
    }
  }

  /**
   * Get generated code
   * @return {Promise<number>} random card code
   */
  static async generateCode(format = 'qr') {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `${this.API_PATH}/generate`,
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
   * Search for identifiers by substring of identifier code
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
        url: `${this.API_PATH}/search`,
        data: req,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => {
          if (data.identifiers.length) { data.identifiers = data.identifiers.map(identifier => new IdentifierModel(identifier)) }
          resolve(data)
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Load sorted user by page from server
   * @return {Promise<UserModel[]>} Promise with user array or error
   */
  static loadSortedPage(page, direction, columnName, set_page_size = IdentifierModel.PAGE_SIZE) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `${this.API_PATH}/sort`,
        timeout: 600000,
        data: {
          direction, page, page_size: set_page_size, column_name: columnName
        },
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => resolve(data.map(user => new this(user))))
        .catch(err => reject(err))
    })
  }

  // Setters
  /** @type {number} */
  set active_from(value) { this.data_.active_from = value }

  /** @type {number} */
  set active_to(value) { this.data_.active_to = value }

  /** @type {string} */
  set format(value) { this.data_.format = value }

  /** @type {string} */
  set user_name(value) { this.data_.user_name = value }

  /** @type {boolean} */
  set no_expire_delete(value) { this.data_.no_expire_delete = value }

  /** @type {string} */
  set comment(value) { this.data_.comment = value }

  /** @type {string} */
  get format() { return this.data_.format }

  /** @type {string} */
  get user_uuid() { return this.data_.user_uuid }

  // Getters
  /** @type {string} */
  get id() { return this.data_.code }

  /** @type {boolean} */
  get no_expire_delete() { return this.data_.no_expire_delete }

  /** @type {number} */
  get active_from() { return this.data_.active_from }

  /** @type {number} */
  get active_to() { return this.data_.active_to }

  /** @type {string} */
  get user_type() { return this.data_.user_type }

  /** @type {string} */
  get user_name() { return this.data_.user_name ? this.data_.user_name : 'Не привязан' }

  /** @type {string} */
  get comment() { return this.data_.comment }

  /** @type {string} */
  set user_uuid(value) { this.data_.user_uuid = value }

  get settings() {
    return {
      code: this.code,
      privilege: this.privilege,
      disposable: this.disposable,
      active_from: DateTime.fromMillis(this.active_from).toFormat('yyyy-LL-dd'),
      active_to: DateTime.fromMillis(this.active_to).toFormat('yyyy-LL-dd'),
      comment: this.comment,
      no_expire_delete: this.no_expire_delete,
      ext_privileges: this.ext_privileges
    }
  }

  /** @type {string} */
  get active_from_string() { return DateTime.fromMillis(this.active_from).toFormat('dd.MM.yyyy') }

  /** @type {string} */
  get active_to_string() { return DateTime.fromMillis(this.active_to).toFormat('dd.MM.yyyy') }
}
