/**
 * Audit event model module
 * @module models/audit-event
 * @see AuditEventModel
 */

import m from 'mithril'
import EventModel from './event'

/**
 * @class AuditEventModel represents audit event model
 * @alias AuditEventModel
 */
class AuditEventModel extends EventModel {
  static get TYPE() { return 'audit' }

  static get TYPE_FILTER_PROP() { return 'reason' }

  static get UI_NAME() { return 'Аудит' }

  /**
   * @typedef AuditEventModel.EventParameters
   * @type {object}
   * @property {string} uuid        - event UUID
   * @property {number} timestamp   - event occurance timestamp in milliseconds
   * @property {string} type        - event type
   * @property {string} object_id   - event object id
   * @property {string} object_name - event object short description
   * @property {string} object_type - event object api path (type)
   * @property {string} author_id   - event author id
   * @property {string} author_name - event author short description
   * @property {string} author_type - event author type
   */

  /**
   * Create new audit event model instance
   * @param {AuditEventModel.EventParameters} data - audit event parameters
   */
  constructor(data) {
    super(data)
    this.humanType_ = this.data_.type
    this.rowClass_ = ''
    this.textClass_ = ''

    // User data from server if loaded
    if (this.constructor.type_list.length) {
      this.setupHumanType()
      return
    }

    switch (this.data_.reason) {
      case 'CREATE':
        this.humanType_ = 'создание'
        this.rowClass_ = 'table-success'
        this.textClass_ = 'text-success'
        break
      case 'MODIFY_DATA':
        this.humanType_ = 'редактирование данных пользователем'
        this.rowClass_ = ''
        break
      case 'INTERNAL_MODIFY_DATA':
        this.humanType_ = 'изменение данных системой'
        this.rowClass_ = ''
        break
      case 'MODIFY_TOKEN':
        this.humanType_ = 'редактирование прав доступа пользователем'
        this.rowClass_ = 'table-warning'
        this.textClass_ = 'text-warning'
        break
      case 'INTERNAL_MODIFY_TOKEN':
        this.humanType_ = 'изменение прав доступа системой'
        this.rowClass_ = ''
        break
      case 'DELETE':
        this.humanType_ = 'удаление'
        this.rowClass_ = 'table-danger'
        this.textClass_ = 'text-danger'
        break
      case 'EXECUTE_TOKEN_ACCEPTED':
        this.humanType_ = `вход в систему пользователя ${this.data_.author_name}`
        this.rowClass_ = 'table-success'
        this.textClass_ = 'text-success'
        break
      case 'EXECUTE_TOKEN_REJECTED':
        this.humanType_ = `неудачная попытка входа в систему пользователя ${this.data_.author_name}`
        this.rowClass_ = 'table-warning'
        this.textClass_ = 'text-warning'
        break
      default: this.rowClass_ = ''
    }
  }

  /** @type {string} */
  get object_id() { return this.data_.object_id || '' }

  /** @type {string} */
  get object_name() { return this.data_.object_name || '' }

  /** @type {string} */
  get author_id() { return this.data_.author_id || '' }

  /** @type {string} */
  get author_name() { return this.data_.author_name || '' }

  /** @type {object} */
  get author_link() { return m('a', { href: '/skd/auth_users', oncreate: m.route.link }, this.author_name) }

  /** @type {string} */
  get object_link() { return `/${this.data_.object_type}/${this.data_.object_id}` }

  /** @type {boolean} */
  get checked() { return this.checked_ }

  /** @type {object} */
  get href() {
    if (this.data_.type === 'DELETE') {
      return this.object_name
    }

    switch (this.data_.object_type) {
      case 'staff':
        return m('a', { href: `/employee/${this.data_.object_id}`, oncreate: m.route.link }, this.object_name)
      case 'cards':
        return m('a', { href: `/card/${this.data_.object_id}`, oncreate: m.route.link }, this.object_name)
      case 'devices':
        return m('a', { href: '/skd/device_list', oncreate: m.route.link }, this.object_name)
      case 'access_points':
        return m('a', { href: '/skd/access_points', oncreate: m.route.link }, this.object_name)
      case 'access_profiles':
        return m('a', { href: '/admin/access_profiles', oncreate: m.route.link }, this.object_name)
      case 'auth_users':
        return m('a', { href: '/skd/auth_users', oncreate: m.route.link }, this.object_name)
      case 'notification_events/user_defined_notifications':
        return m('a', { href: '/skd/notifications', oncreate: m.route.link }, this.object_name)
      case 'tt_export/configs':
      case 'apb_export_configs':
        return m('a', { href: '/reports/tt_export', oncreate: m.route.link }, this.object_name)
      case 'tt_report/configs':
      case 'apb_report_configs':
        return m('a', { href: '/reports/tt_report_configs', oncreate: m.route.link }, this.object_name)
      case 'access_points_automations':
        return m('a', { href: '/skd/access_points_automations', oncreate: m.route.link }, this.object_name)
      default:
        return m(`a[href=${this.object_link}]`, { oncreate: m.route.link }, this.object_name)
    }
  }

  /** @type {object} */
  get description_map() {
    const ret = {
      time_string: 'Время',
      date_string: 'Дата',
      author_link: 'Кто изменил'
    }

    ret.href = this.data_.object_type === 'staff' ? 'Кого изменил' : 'Что изменил'

    return ret
  }

  /** @type {object} */
  get export_map() {
    return {
      type: 'Событие',
      object_name: 'Что изменено',
      author_name: 'Имя изменившего'
    }
  }

  setupHumanType() {
    const type = this.constructor.type_list.find(item => item.reason === `${this.data_.type}:${this.data_.reason}`)
    if (type) { this.humanType_ = type.description } else { this.humanType_ = this.data_.reason }
  }
}

export default AuditEventModel
