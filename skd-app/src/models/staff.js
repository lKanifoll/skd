/**
 * Staff model module
 * @module models/user
 */
import UserModel from './user'

/**
 * @class StaffModel represents employees
 * @alias StaffModel
 */
class StaffModel extends UserModel {
  static get TYPE() { return 'staff' }
}

export default StaffModel
