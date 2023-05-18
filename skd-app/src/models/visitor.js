/**
 * Staff model module
 * @module models/visitors
 */
import { DateTime } from 'luxon'
import m from 'mithril'
import UserModel from './user'
import AuthService from '../services/auth'
import Util from '../utils/util'

/**
 * @class VisitorsModel represents visitors
 * @alias VisitorModel
 */
class VisitorModel extends UserModel {
  static get TYPE() { return 'visitors' }

  constructor(data) {
    super(data)
    delete this.data_.cards
    delete this.data_.biometry
    delete this.data_.access_point
    delete this.data_.pin
  }

  /**
   * Count visitor count
   * @return {Promise<number>} promise with staff count
   */
  static count(options) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/visitors/count',
        data: options,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(res => resolve(res.count))
        .catch(err => reject(err))
    })
  }

  // Getters
  /** @type {string} */
  get identifier_format() { return this.data_.identifier_format }

  /** @type {string} */
  get comment() { return this.data_.comment }

  /** @type {string} */
  get company() { return this.data_.company }

  /** @type {string} */
  get code() { return this.data_.code }

  /** @type {string} */
  get last_access() { return this.data_.last_access }

  /** @type {string} */
  get status() { return this.data_.status }

  /** @type {string} */
  get last_access_date_string() { return this.last_access && DateTime.fromMillis(+this.last_access).toFormat('dd.MM.yyyy HH:mm') }

  /** @type {string} */
  get first_access() { return this.data_.first_access }

  /** @type {string} */
  get first_access_date_string() { return this.first_access && DateTime.fromMillis(+this.first_access).toFormat('dd.MM.yyyy HH:mm') }

  /** @type {string} */
  get phone() { return this.data_.phone }

  /** @type {string} */
  get email() { return this.data_.email }

  // Setters
  /** @type {string} */
  set code(value) { this.data_.code = value }

  /** @type {string[]} */
  set comment(value) { this.data_.comment = value }

  /** @type {string} */
  set identifier_format(value) { this.data_.identifier_format = value }

  /** @type {string} */
  set company(value) { this.data_.company = value }

  /** @type {string} */
  set status(value) { this.data_.status = value }

  /** @type {string} */
  set phone(value) { this.data_.phone = value }

  /** @type {string} */
  set email(value) { this.data_.email = value }
}

export default VisitorModel
