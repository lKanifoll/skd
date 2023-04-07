const UserModel = require('./user')

/**
 * Visitor model module
 * @module nosql/staff
 * @see module:nosql/staff
 * @see module:nosql/card
 */

/**
 * Class VisitorModel represents visitor
 * @alias VisitorModel
 */
class StaffModel extends UserModel {
  /**
   * Visitor class type
   * @type {String}
   * @readonly
   */
  static get TYPE() { return 'staff' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'staff_all' }
}

module.exports = StaffModel
