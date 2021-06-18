/**
 * AuditEvent model implementation
 * @module nosql/event
 * @see AuditEventModel
 */

const path = require('path')
const EventModel = require(path.join(__dirname, './event'))

/**
 * @class AuditEventModel represents audit event db model
 * @extends EventModel
 * @alias AuditEventModel
 */
class AuditEventModel extends EventModel
{
  /**
   * @typedef AuditEventModel.EventParameters
   * @type {object}
   * @property {string} uuid         - event UUID
   * @property {string} type         - event type: CREATE, MODIFY, DELETE
   * @property {string} object_id    - object id on which event was triggered
   * @property {string} object_type  - event object type
   * @property {string} object_name  - object short description
   * @property {string} author_id    - event author id
   * @property {string} author_name  - event author short description
   * @property {string} author_type  - event author type
   */

  static get EVENTS_DESCRIPTION() {
    return [
      { reason: 'CREATE', type: 'DATA', description: 'Объект создан' },
      { reason: 'DELETE', type: 'DATA', description: 'Объект удалён' },
      { reason: 'MODIFY_DATA', type: 'DATA', description: 'Данные объекта изменены пользователем' },
      { reason: 'MODIFY_TOKEN', type: 'ACCESS', description: 'Права доступа объекта изменены пользователем' },
      { reason: 'INTERNAL_MODDIFY_DATA', type: 'DATA', description: 'Данные объекта изменены системой' },
      { reason: 'INTERNAL_MODIFY_TOKEN', type: 'ACCESS', description: 'Права доступа объекта изменены системой' },
      { reason: 'EXECUTE_TOKEN_ACCEPTED', type: 'EXECUTE_TOKEN', description: 'Пользователь успешно вошёл в систему' },
      { reason: 'EXECUTE_TOKEN_REJECTED', type: 'EXECUTE_TOKEN', description: 'Неудачная попытка входа в систему' },
    ]
  }

  static get TYPE() { return 'audit' }

  /**
   * Create new AuditEventModel instance
   * @param {AuditEventModel.EventParameters} params - Event parameters
   */
  constructor(params) {
   super(params)
  }
}

module.exports = AuditEventModel
