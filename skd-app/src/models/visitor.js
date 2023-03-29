/**
 * Staff model module
 * @module models/visitors
 */
import UserModel from './user'

/**
 * @class VisitorsModel represents visitors
 * @alias VisitorModel
 */
class VisitorModel extends UserModel {
  static get TYPE() { return 'visitors' }

  constructor(data) {
    super(data)
    this.data_.identifier_format = data ? data.identifier_format || 'qr' : 'qr'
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

  // Setters
  /** @type {string} */
  set code(value) { this.data_.code = value }

  /** @type {string[]} */
  set comment(value) { this.data_.comment = value }

  /** @type {string} */
  set identifier_format(value) { this.data_.identifier_format = value }

  /** @type {string} */
  set company(value) { this.data_.company = value }
}

export default VisitorModel
