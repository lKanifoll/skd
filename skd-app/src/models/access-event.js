/**
 * Access event model module
 * @module models/access-event
 * @see AccessEventModel
 */

import m from 'mithril'
import EventModel from './event'
import Localized from './localiztion'

/**
 * @class AccessEventModel represents access event model
 * @alias AccessEventModel
 */
class AccessEventModel extends EventModel {
  static get TYPE() { return 'access' }

  static get TYPE_FILTER_PROP() { return 'type_reason' }

  static get UI_NAME() { return new Localized().journalAccessTab }

  static transformTypeList(list) {
    list.forEach(item => { item.reason = `${item.type}:${item.reason}` })
    return list
  }

  /**
   * Create new event model instance from event raw data
   * @param {object} data - event raw data
   */
  constructor(data) {
    super(data)
    this.humanType_ = this.data_.reason
    this.rowClass_ = ''
    this.textClass_ = ''

    switch (this.data_.type) {
      case 'REQUEST': this.rowClass_ = ''; this.textClass_ = 'text-primary'; break
      case 'PARTIALLY EXECUTED':
      case 'EXECUTED':
      case 'ALLOWED': this.rowClass_ = ''; this.textClass_ = 'text-success'; break
      case 'UNEXECUTED': this.rowClass_ = 'table-warning'; this.textClass_ = 'text-warning'; break
      case 'FORBIDDEN': this.rowClass_ = 'table-danger'; this.textClass_ = 'text-danger'; break
      default: this.rowClass_ = ''
    }

    // User data from server if loaded
    if (this.constructor.type_list.length) {
      this.setupHumanType()
      return
    }

    switch (this.data_.reason) {
      case 'ACCESS REQUEST': this.humanType_ = this.localized_.accessReasonRequest; break

      case 'ACCESS POINT': this.humanType_ = this.localized_.accessReasonPoint; break
      case 'ACCESS PROFILE': this.humanType_ = this.localized_.accessReasonProfile; break
      case 'PIN CODE': this.humanType_ = this.localized_.accessReasonPinCode; break
      case 'BUTTON PRESSED': this.humanType_ = this.data_.type === 'REQUEST' ? this.localized_.accessReasonButtonPressedTrue : this.localized_.accessReasonButtonPressedFalse; break
      case 'REMOTE BUTTON PRESSED': this.humanType_ = this.data_.type === 'REQUEST' ? this.localized_.accessReasonRemoteButtonTrue : this.localized_.accessReasonRemoteButtonFalse; break
      case 'ACCESS POINT UNBLOCKED': this.humanType_ = this.localized_.accessReasonPointUnblocked; break

      case 'REQUEST TIMEOUT': this.humanType_ = this.localized_.accessReasonRequestTimeout; break
      case 'NO PROFILE': this.humanType_ = this.localized_.accessReasonNoProfile; break
      case 'APB': this.humanType_ = this.localized_.accessReasonApb; break
      case 'NOT IN PROFILE': this.humanType_ = this.localized_.accessReasonNotInProfile; break
      case 'NO SCHEDULE': this.humanType_ = this.localized_.accessReasonNoSchedule; break
      case 'NOT IN SCHEDULE': this.humanType_ = this.localized_.accessReasonNotInSchedule; break
      case 'NO CARD USER': this.humanType_ = this.localized_.accessReasonNoCardUser; break
      case 'UNKNOWN CARD': this.humanType_ = this.localized_.accessReasonUnknownCard; break
      case 'LOW CARD PRIVILEGE': this.humanType_ = this.localized_.accessReasonLowCardPrivilege; break
      case 'CARD EXPIRED': this.humanType_ = this.localized_.accessReasonCardExpired; break
      case 'WRONG PIN CODE': this.humanType_ = this.localized_.accessReasonWrongPinCode; break
      case 'ERROR': this.humanType_ = this.localized_.accessReasonError; break
      case 'ACCESS POINT BLOCKED': this.humanType_ = this.localized_.accessReasonPointBlocked; break
      case 'ACCESS POINT SIDE BLOCKED': this.humanType_ = this.localized_.accessReasonPointSideBlocked; break
      case 'ACCESS POINT GUARDED': this.humanType_ = this.localized_.accessReasonPointGuarded; break
      case 'DISPOSABLE CARDS FORBIDDEN': this.humanType_ = this.localized_.accessReasonDisposableCardsForbidden; break
      case 'EXTERNAL RESOLUTION': this.humanType_ = this.localized_.accessReasonExternalResolution; break
      case 'EXTERNAL RESOLUTION TIMEOUT': this.humanType_ = this.localized_.accessReasonExternalResolutionTimeout; break
      case 'DURESS PIN CODE':
        this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.localized_.accessReasonPinCodeTrue : this.localized_.accessReasonPinCodeFalse
        this.rowClass_ = 'table-danger'
        this.textClass_ = 'text-danger'
        break
      default: this.humanType_ = this.data_.reason
    }

    if (this.data_.type === 'EXECUTED') {
      this.humanType_ = this.humanType_
        .replace(this.localized_.accessReasonReplace, this.localized_.accessReasonUtterly).replace(this.localized_.accessReasonAccess, this.localized_.accessReasonPassage)
    }
    if (this.data_.type === 'UNEXECUTED') {
      this.humanType_ = this.humanType_
        .replace(this.localized_.accessReasonReplace, this.localized_.accessReasonNoUtterly).replace(this.localized_.accessReasonAccess, this.localized_.accessReasonPassage)
    }
  }

  setupHumanType() {
    const type = this.constructor.type_list.find(item => item.reason === `${this.data_.type}:${this.data_.reason}`)
    if (type) { this.humanType_ = type.description } else { this.humanType_ = this.data_.reason }

    if (this.data_.reason === 'DURESS PIN CODE') {
      this.rowClass_ = 'table-danger'
      this.textClass_ = 'text-danger'
    }
  }

  createMoveDirection() {
    let direction = ''
    if (this.data_.from || this.data_.to) {
      if (this.data_.from) { direction += `${this.data_.from} ` }
      direction += '->'
      if (this.data_.to) { direction += ` ${this.data_.to}` }
    }

    return direction
  }

  /** @type {string} */
  get user_uuid() { return this.data_.user_uuid }

  /** @type {string} */
  get user_name() { return this.data_.user_name || '' }

  /** @type {string} */
  get access_point_uuid() { return this.data_.access_point_uuid }

  /** @type {string} */
  get access_point_name() {
    const direction = this.createMoveDirection()
    return `<span class="show-text-xl-nowrap">${this.data_.access_point_name}</span>${direction ? ` <span class="d-inline-block">(${direction})</span>` : ''}`
  }

  /** @type {string} */
  get access_point_name_export() {
    return `${this.data_.access_point_name}`
  }

  /** @type {string} */
  get direction_travel_export() {
    const direction = this.createMoveDirection()
    return `${direction}`
  }

  /** @type {string} */
  get user_link() { return `/employee/${this.data_.user_uuid}` }

  /** @type {boolean} */
  get checked() { return this.checked_ }

  /** @type {object} */
  get author_link() {
    if (this.user_name) {
      return m('span', [
        m(`a.show-text-xxl-nowrap[href=${this.user_link}]`, { oncreate: m.route.link }, this.user_name),
        this.data_.card_code
          ? m(`a.d-inline-block[href=/card/${this.data_.card_code}]`, { oncreate: m.route.link }, `(${this.localized_.eventModelCard} #${this.data_.card_code})`)
          : null
      ])
    }

    if (this.data_.reason === 'UNKNOWN CARD') {
      return m('span', [
        m('span.d-inline-block.mr-xl-1', this.localized_.eventModelUnknown),
        m('span', ` (${this.localized_.eventModelCard} #${this.data_.card_code})`)
      ])
    }

    return m('span', [
      m('span.d-inline-block.mr-xl-1', this.localized_.eventModelUnknown),
      this.data_.card_code
        ? m(`a.d-inline-block[href=/card/${this.data_.card_code}]`, { oncreate: m.route.link }, `(${this.localized_.eventModelCard} #${this.data_.card_code})`)
        : null
    ])
  }

  /** @type {object} */
  get href() { return m('a[href=/skd/access_points]', { oncreate: m.route.link }, m.trust(this.access_point_name)) }

  /** @type {object} */
  get staff_link() {
    return m(`a[href=${this.user_link}]`, { oncreate: m.route.link }, this.user_name)
  }

  get card_link() {
    return this.data_.reason === 'UNKNOWN CARD'
      ? m('span', this.data_.card_code)
      : m(`a[href=/card/${this.data_.card_code}]`, { oncreate: m.route.link }, this.data_.card_code)
  }

  /** @type {string} */
  get card_export() {
    return this.data_.card_code
  }

  /** @type {string} */
  get car_number() {
    return this.data_.car_number
  }

  /** @type {object} */
  get description_map() {
    const ret = {
      time_string: this.localized_.DateTimeSetTimeLabel,
      date_string: this.localized_.DateTimeSetDateLabel,
      href: this.localized_.eventModelWhere,
      staff_link: this.localized_.eventModelStaff
    }

    if (this.data_.card_code) { ret.card_link = this.localized_.accessPointIdentificationValueCard }
    if (this.data_.pin) { ret.pin_code = this.localized_.eventModelPin }
    if (this.data_.car_number) { ret.car_number = this.localized_.eventModelCarNumber }

    return ret
  }

  /** @type {object} */
  get export_map() {
    return {
      type: this.localized_.eventModelEvent,
      access_point_name_export: this.localized_.eventModelAccessPoint,
      direction_travel_export: this.localized_.eventModelDirection,
      user_name: this.localized_.eventModelFullName,
      card_export: this.localized_.eventModelCard,
    }
  }

  /** @type {string} */
  get pin_code() { return '********' }

  /** @type {string} */
  get pin_action() { return this.data_.pin }

  /** @type {number} */
  get card_code() { return this.data_.card_code }

  /** @type {string} */
  get to() { return this.data_.to }

  /** @type {string} */
  get from() { return this.data_.from }
}

export default AccessEventModel
