/**
 * Notification event model module
 * @module models/notification-event
 * @see NotificationEventModel
 */

import m from 'mithril'
import EventModel from './event'

/**
 * @class NotificationEventModel implementes notification event
 * @extends EventModel
 * @alias NotificationEventModel
 */
class NotificationEventModel extends EventModel {
  /** @type {string} */
  static get TYPE() { return 'notification' }

  static get TYPE_FILTER_PROP() { return 'notification_type' }

  static get UI_NAME() { return 'Оповещения' }

  /**
   * Create new NotificationEventModel instance
   * @param {NotificationEventModel.Parameters} data - notification event data
   */
  constructor(data) {
    super(data)
    this.humanType_ = this.data_.reason
    switch (this.data_.type) {
      case 'INFO': this.textClass_ = 'text-primary'; break
      case 'WARN': this.textClass_ = 'text-warning'; this.rowClass_ = 'table-warning'; break
      case 'ALERT': this.textClass_ = 'text-danger'; this.rowClass_ = 'table-danger'; break
      default: break
    }

    switch (this.source_type) {
      case 'HARDWARE': this.author_ = 'Устройство на контроллере'; this.subsystem_ = this.author_; break
      case 'NETWORK': this.subsystem_ = 'Сетевая служба'; this.author_ = this.source; break
      case 'SERVICE': this.author_ = this.source; this.subsystem_ = 'Сервис СКУД'; break
      case 'SECURITY': this.author_ = 'Точка прохода на контроллере'; break
      case 'VISITOR': this.author_ = m('a', { href: `/visitor/${this.source.split(':')[1]}`, oncreate: m.route.link }, this.source.split(':')[0]); break
      default: this.author_ = m('a', { href: '/skd/cluster', oncreate: m.route.link }, `Контроллер ${this.data_.controller}`)
    }
  }

  /** @type {string} */
  get controller() { return this.data_.controller }

  /** @type {string} */
  get reason() { return this.data_.reason || '' }

  /** @type {string} */
  get notification_type() { return this.data_.type }

  /** @type {object} */
  get href() { return m('a', { href: '/skd/cluster', oncreate: m.route.link }, `Контроллер ${this.controller}`) }

  /** @type {object} */
  get controller_link() { return m('a', { href: '/skd/cluster', oncreate: m.route.link }, this.controller) }

  /** @type {string|object} */
  get author_link() { return this.author_ }

  /** @type {string} */
  get subsystem_name() { return this.subsystem_ }

  /** @type {string} */
  get source() { return this.data_.source }

  /** @type {string} */
  get source_type() { return this.data_.source_type }

  /** @type {number} */
  get error_code() { return this.data_.error_code }

  /** @type {object} */
  get description_map() {
    const ret = {
      time_string: 'Время:',
      date_string: 'Дата:',
      author_link: this.source_type === 'VISITOR' ? 'Посетитель:' : 'Подсистема:',
      controller_link: 'Контроллер:'
    }

    if (this.data_.error_code) {
      ret.error_code = 'Код ошибки:'
    }

    return ret
  }

  /** @type {object} */
  get export_map() {
    return {
      notification_type: 'Тип оповещения:',
      reason: 'Событие:',
      controller: 'Контроллер:',
      subsystem_name: 'Подсистема:'
    }
  }
}

export default NotificationEventModel
