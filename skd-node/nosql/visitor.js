const StaffModel = require('./staff')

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
class VisitorModel extends StaffModel {
  /**
   * Audit events object type
   * @type {String}
   * @readonly
   */
  static get TYPE() { return 'visitor' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'visitors_all' }
}
module.exports = VisitorModel
