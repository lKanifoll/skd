/**
 * AuditEvent model implementation
 * @module nosql/event
 * @see AuditEventModel
 */

const path = require('path')
const EventModel = require(path.join(__dirname, './event.js'))

class AccessEventModel extends EventModel
{

  static get EVENTS_DESCRIPTION() {
    return [
      { type: 'ACCESS REQUEST', category: 'REQUEST' },
      { type: 'ACCESS GRANTED', category: 'ALLOWED' },
      { type: 'ACCESS DENIED', category: 'FORBIDDEN' }
    ]
  }

  static get TYPE() { return 'access' }

  constructor(params) {
    super(params)
  }
}

module.exports = AccessEventModel
