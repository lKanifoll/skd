const path = require('path')
const EventModel = require(path.join(__dirname, './event'))

class NotificationEventModel extends EventModel {
  static get TYPE() { return 'notification' }

  static get EVENTS_DESCRIPTION()  {
    return [
      { reason: '', type: 'INFO', description: 'Информационное сообщение' },
      { reason: '', type: 'WARN', description: 'Предупреждение' },
      { reason: '', type: 'ALERT', description: 'Тревога' }
    ]
  }

  constructor(data) {
    super(data)
  }
}

module.exports = NotificationEventModel
