/**
 * Access event model module
 * @module models/access-event
 * @see AccessEventModel
 */

import m from 'mithril'
import EventModel from './event'

/**
 * @class AccessEventModel represents access event model
 * @alias AccessEventModel
 */
class AccessEventModel extends EventModel {
  static get TYPE() { return 'access' }

  static get TYPE_FILTER_PROP() { return 'type_reason' }

  static get UI_NAME() { return 'Доступ' }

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
    }

    // switch (this.data_.reason) {
    //   case 'ACCESS REQUEST': this.humanType_ = 'запрос доступа'; break

    //   case 'ACCESS POINT': this.humanType_ = 'доступ разрешён через личную ТП'; break
    //   case 'ACCESS PROFILE': this.humanType_ = 'доступ разрешён по профилю'; break
    //   case 'PIN CODE': this.humanType_ = 'доступ разрешён по пин коду точки прохода'; break
    //   case 'BUTTON PRESSED': this.humanType_ = this.data_.type === 'REQUEST' ? 'нажата кнопка' : 'доступ разрешён по нажатию кнопки'; break
    //   case 'REMOTE BUTTON PRESSED': this.humanType_ = this.data_.type === 'REQUEST' ? 'нажата кнопка удалённого открытия' : 'доступ разрешён по нажатию кнопки удалённого открытия'; break
    //   case 'ACCESS POINT UNBLOCKED': this.humanType_ = 'доступ разрешён: точка прохода разблокирована'; break

    //   case 'REQUEST TIMEOUT': this.humanType_ = 'доступ запрещён: достигнут таймаут запроса'; break
    //   case 'NO PROFILE': this.humanType_ = 'доступ запрещён: не назначен профиль'; break
    //   case 'APB': this.humanType_ = 'доступ запрещён: нарушение правил зонального контроля'; break
    //   case 'NOT IN PROFILE': this.humanType_ = 'доступ запрещён: недостаточно прав'; break
    //   case 'NO SCHEDULE': this.humanType_ = 'доступ запрещён: нет расписания'; break
    //   case 'NOT IN SCHEDULE': this.humanType_ = 'доступ запрещён: вне расписания'; break
    //   case 'NO CARD USER': this.humanType_ = 'доступ запрещён: карта не привязана к пользователю'; break
    //   case 'UNKNOWN CARD': this.humanType_ = 'доступ запрещён: неизвестная карта'; break
    //   case 'LOW CARD PRIVILEGE': this.humanType_ = 'доступ запрещён: низкий уровень привилегий карты'; break
    //   case 'CARD EXPIRED': this.humanType_ = 'доступ запрещён: время действия карты истекло'; break
    //   case 'WRONG PIN CODE': this.humanType_ = 'доступ запрещён: неверный пин код'; break
    //   case 'ERROR': this.humanType_ = 'Ошибка системы!'; break
    //   case 'ACCESS POINT BLOCKED': this.humanType_ = 'доступ запрещён: точка прохода заблокирована'; break
    //   case 'ACCESS POINT SIDE BLOCKED': this.humanType_ = 'доступ запрещён: точка прохода частично заблокирована'; break
    //   case 'ACCESS POINT GUARDED': this.humanType_ = 'доступ запрещён: точка прохода на охране'; break
    //   case 'DISPOSABLE CARDS FORBIDDEN': this.humanType_ = 'доступ по разовым картам запрещён'; break
    //   case 'EXTERNAL RESOLUTION': this.humanType_ = 'доступ разрешен: подтвержден оператором'; break
    //   case 'EXTERNAL RESOLUTION TIMEOUT': this.humanType_ = 'доступ запрещён: истекло время ожидания'; break
    //   case 'DIFFERENT USER': this.humanType_ = 'доступ запрещён: карта или пин принадлежат другому пользователю'; break
    //   case 'DURESS PIN CODE':
    //     this.humanType_ = this.data_.type === 'FORBIDDEN' ? 'доступ по пин коду под принуждением запрещён' : 'доступ разрешён по пин коду под принуждением'
    //     this.rowClass_ = 'table-danger'
    //     this.textClass_ = 'text-danger'
    //     break
    //   default: this.humanType_ = this.data_.reason
    // }

    // if (this.data_.type === 'EXECUTED') { this.humanType_ = this.humanType_.replace('разрешён', 'совершён').replace('доступ', 'проход') }
    // if (this.data_.type === 'UNEXECUTED') { this.humanType_ = this.humanType_.replace('разрешён', 'не совершён').replace('доступ', 'проход') }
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
  get user_link() { return `/${this.data_.user_type === 'visitor' ? 'visitor' : 'employee'}/${this.data_.user_uuid}` }

  /** @type {boolean} */
  get checked() { return this.checked_ }

  /** @type {object} */
  get author_link() {
    if (this.user_name) {
      return m('span', [
        m(`a.show-text-xxl-nowrap[href=${this.user_link}]`, { oncreate: m.route.link }, this.user_name),
        this.data_.card_code
          ? this.data_.card_code.split(' ')
            .map(code => m(`a.d-inline-block[href=/card/${code}]`, { oncreate: m.route.link }, `(индентификатор #${code})`))
          : null
      ])
    }

    if (this.data_.reason === 'UNKNOWN CARD') {
      return m('span', [
        m('span.d-inline-block.mr-xl-1', 'неизвестно'),
        m('span', ` (индентификатор #${this.data_.card_code})`)
      ])
    }

    return m('span', [
      m('span.d-inline-block.mr-xl-1', 'неизвестно'),
      this.data_.card_code
        ? m(`a.d-inline-block[href=/card/${this.data_.card_code}]`, { oncreate: m.route.link }, `(карта #${this.data_.card_code})`)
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
    const codes = this.data_.card_code.split(' ')

    // При многофакторной аутинтефикации записываем все коды карт по которым произошел проход
    const codeElements = codes.length > 1
      ? m('ul', { style: { 'padding-left': '0.9em', 'margin-bottom': '0' } },
        codes.map(code => m('li', m(`a[href=/card/${code}]`, { oncreate: m.route.link }, `${code}`))))
      : m(`a[href=/card/${this.data_.card_code}]`, { oncreate: m.route.link }, this.data_.card_code)

    return this.data_.reason === 'UNKNOWN CARD'
      ? m('span', this.data_.card_code)
      : codeElements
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
      time_string: 'Время:',
      date_string: 'Дата:',
      href: 'Куда:',
      staff_link: this.data_.user_type === 'visitor' ? 'Посетитель:' : 'Сотрудник:'
    }

    if (this.data_.card_code) {
      switch (this.data_.identifier_format) {
        case 'qr':
          ret.card_link = 'По QR-коду:'
          break
        case 'barcode':
          ret.card_link = 'По штрихкоду:'
          break
        default:
          ret.card_link = 'По карте:'
          break
      }
    }
    if (this.data_.pin) { ret.pin_code = 'По пин коду:' }
    if (this.data_.car_number) { ret.car_number = 'По номеру авто:' }

    return ret
  }

  /** @type {object} */
  get export_map() {
    return {
      type: 'Событие:',
      access_point_name_export: 'Точка прохода:',
      direction_travel_export: 'Направление прохода:',
      user_name: 'ФИО пользователя:',
      card_export: 'Идентификатор:',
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

  /** @type {string} */
  get user_type() { return this.data_.user_type }
}

export default AccessEventModel
