/**
 * Notification event model module
 * @module models/notification-event
 * @see NotificationEventModel
 */

import EventModel from './event'

class NotificationEventModel extends EventModel {
  /** @type {string} */
  static get TYPE() { return 'notification' }

  constructor(data) {
    super(data)
    switch (this.data_.type) {
      case 'INFO': this.humanType_ = 'Информационное сообщение'; this.textClass_ = 'text-primary'; break
      case 'WARN': this.humanType_ = 'Предупреждение'; this.textClass_ = 'text-warning'; this.rowClass_ = 'table-warning'; break
      case 'ALERT': this.humanType_ = 'Тревога'; this.textClass_ = 'text-danger'; this.rowClass_ = 'table-danger'; break
    }
  }

  /** @type {string} */
  get controller() { return this.data_.controller }
  /** @type {string} */
  get reason() { return this.data_.reason || '' }
  get href() { return this.controller }
  get author_link() { return this.controller }

  /** @type {object} */
  get description_map() {
    return {
      'Время': 'time_string',
      'Дата': 'date_string',
      'Контроллер': 'controller',
      'Событие': 'reason'
    }
  }
}

export default NotificationEventModel
