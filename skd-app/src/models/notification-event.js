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
    this.humanType_ = this.data_.reason
    switch (this.data_.type) {
      case 'INFO': this.textClass_ = 'text-primary'; break
      case 'WARN': this.textClass_ = 'text-warning'; this.rowClass_ = 'table-warning'; break
      case 'ALERT': this.textClass_ = 'text-danger'; this.rowClass_ = 'table-danger'; break
    }

    // this.author_ =
  }

  /** @type {string} */
  get controller() { return this.data_.controller }
  /** @type {string} */
  get reason() { return this.data_.reason || '' }
  get href() { return this.controller }
  get author_link() { return this.author_ }
  get source() { return this.data_.source }
  get source_type() { return this.data_.source_type }

  /** @type {object} */
  get description_map() {
    return {
      'Время': 'time_string',
      'Дата': 'date_string',
      'Контроллер': 'controller',
    }
  }
}

export default NotificationEventModel
