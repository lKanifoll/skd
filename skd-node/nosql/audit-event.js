/**
 * AuditEvent model implementation
 * @module nosql/event
 * @see AuditEventModel
 */

const path = require('path')
const localized = require('../util/localization')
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
      { reason: 'CREATE', type: 'DATA', description: localized.auditEventObjectCreated },
      { reason: 'DELETE', type: 'DATA', description: localized.auditEventObjectDeleted },
      { reason: 'MODIFY_DATA', type: 'DATA', description: localized.auditEventObjectChangedUser },
      { reason: 'MODIFY_TOKEN', type: 'ACCESS', description: localized.auditEventObjectPermissionsChangedUser },
      { reason: 'INTERNAL_MODDIFY_DATA', type: 'DATA', description: localized.auditEventChangedSystem },
      { reason: 'INTERNAL_MODIFY_TOKEN', type: 'ACCESS', description: localized.auditEventPermissionsChangedSystem },
      { reason: 'EXECUTE_TOKEN_ACCEPTED', type: 'EXECUTE_TOKEN', description: localized.auditEventLoginSucces },
      { reason: 'EXECUTE_TOKEN_REJECTED', type: 'EXECUTE_TOKEN', description: localized.auditEventLoginunsuccess },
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
