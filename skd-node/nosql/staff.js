const UserModel = require('./user')

/**
 * Staff model module
 * @module nosql/staff
 * @see module:nosql/staff
 * @see module:nosql/identifier
 */

/**
 * Class StaffModel represents employee
 * @alias StaffModel
 */
class StaffModel extends UserModel {
  /**
   * Staff class type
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

StaffModel.checkUserProfilesExpire()

module.exports = StaffModel
