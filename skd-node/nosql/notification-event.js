const path = require('path')
const EventModel = require(path.join(__dirname, './event'))

class NotificationEventModel extends EventModel {
  static get TYPE() { return 'notification' }

  constructor(data) {
    super(data)
  }
}

module.exports = NotificationEventModel
