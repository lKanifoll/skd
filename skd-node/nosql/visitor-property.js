const UserPropertyModel = require('./user-property')

class VisitorPropertyModel extends UserPropertyModel {
  /**
   * Visitor class type
   * @type {String}
   * @readonly
   */
  static get USER_TYPE() { return 'visitor' }

  static get defaultProperties () {
    return  [
      {
        name: 'surname',
        type: 'string',
        display_name: 'Фамилия',
        required: true,
        default: true,
        show_in_search: true
      }, {
        name: 'name',
        type: 'string',
        display_name: 'Имя',
        required: true,
        default: true,
        show_in_search: true
      }, {
        name: 'second_name',
        type: 'string',
        display_name: 'Отчество',
        required: false,
        default: true,
        show_in_search: true
      }
    ]
  }
}

module.exports = VisitorPropertyModel