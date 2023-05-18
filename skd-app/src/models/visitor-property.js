/**
 * Visitor property model implementation module
 * @module models/visitor-property
 * @see VisitorPropertyModel
 */

import UserPropertyModel from './user-property'

/**
 * @class VisitorPropertyModel represents tunable visitors property
 * @alias VisitorPropertyModel
 */
class VisitorPropertyModel extends UserPropertyModel {
  static get USER_TYPE() { return 'visitors' }
}

export default VisitorPropertyModel
