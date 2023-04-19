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
   * Visitor class type
   * @type {String}
   * @readonly
   */
  static get TYPE() { return 'visitor' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'visitors_all' }

  /**
   * Search read buffer size
   * @type {number}
   */
  static get SEARCH_CHUNK_SIZE() { return 100 }
}

module.exports = VisitorModel
