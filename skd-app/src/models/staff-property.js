/**
 * Staff property model implementation module
 * @module models/staff-property
 * @see StaffPropertyModel
 */

import UserPropertyModel from './user-property'

/**
 * @class StaffPropertyModel represents tunable staff property
 * @alias StaffPropertyModel
 */
class StaffPropertyModel extends UserPropertyModel {
  static get USER_TYPE() { return 'staff' }
}

export default StaffPropertyModel
