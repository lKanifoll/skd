/**
 * Staff model module
 * @module models/visitors
 */
import { DateTime } from 'luxon'
import UserModel from './user'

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

    this.data_.identifier_format = data ? data.identifier_format || 'qr' : 'qr'
    this.data_.status = data ? data.status || 'WAITING' : 'WAITING'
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
}

export default VisitorModel
