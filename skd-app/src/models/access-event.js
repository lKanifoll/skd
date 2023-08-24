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
      return
    }

    switch (this.data_.reason) {
      case 'ACCESS REQUEST': this.humanType_ = this.data_.type === 'REQUEST' ? 'Запрос на доступ через точку прохода' : ''; break
      case 'BUTTON PRESSED': {
        switch (this.data_.type) {
          case 'REQUEST': this.humanType_ = 'Запрос прохода через точку прохода по нажатию кнопки'; break
          case 'ALLOWED': this.humanType_ = 'Разрешён проход по нажатию кнопки'; break
          case 'EXECUTED': this.humanType_ = 'Совершён проход по нажатию кнопки'; break
          case 'PARTIALLY EXECUTED': this.humanType_ = 'Частично совершён проход по нажатию кнопки'; break
          case 'UNEXECUTED': this.humanType_ = 'Несовершённый проход по нажатию кнопки'; break
          default: this.humanType_ = this.data_.reason
        }
        break
      }
      case 'REMOTE BUTTON PRESSED': {
        switch (this.data_.type) {
          case 'REQUEST': this.humanType_ = 'Запрос прохода через точку прохода по нажатию кнопки удалённого открытия'; break
          case 'ALLOWED': this.humanType_ = 'Разрешён проход по нажатию кнопки удалённого открытия'; break
          case 'EXECUTED': this.humanType_ = 'Совершён проход по нажатию кнопки удалённого открытия'; break
          case 'PARTIALLY EXECUTED': this.humanType_ = 'Частично совершён проход по нажатию кнопки удалённого открытия'; break
          case 'UNEXECUTED': this.humanType_ = 'Несовершённый проход по нажатию кнопки удалённого открытия'; break
          default: this.humanType_ = this.data_.reason
        }
        break
      }
      case 'ACCESS POINT': {
        switch (this.data_.type) {
          case 'ALLOWED': this.humanType_ = 'Разрешён проход через личную точку прохода'; break
          case 'EXECUTED': this.humanType_ = 'Совершён проход через личную точку прохода'; break
          case 'PARTIALLY EXECUTED': this.humanType_ = 'Частично совершён проход через личную точку прохода'; break
          case 'UNEXECUTED': this.humanType_ = 'Несовершённый проход через личную точку прохода'; break
          default: this.humanType_ = this.data_.reason
        }
        break
      }
      case 'ACCESS PROFILE':
      {
        switch (this.data_.type) {
          case 'ALLOWED': this.humanType_ = 'Разрешён проход по профилю доступа'; break
          case 'EXECUTED': this.humanType_ = 'Совершён проход по профилю доступа'; break
          case 'PARTIALLY EXECUTED': this.humanType_ = 'Частично совершён проход по профилю доступа'; break
          case 'UNEXECUTED': this.humanType_ = 'Несовершённый проход по профилю доступа'; break
          default: this.humanType_ = this.data_.reason
        }
        break
      }
      case 'PIN CODE': {
        switch (this.data_.type) {
          case 'ALLOWED': this.humanType_ = 'Разрешён проход по пин коду точки прохода'; break
          case 'EXECUTED': this.humanType_ = 'Совершён проход по пин коду точки прохода'; break
          case 'PARTIALLY EXECUTED': this.humanType_ = 'Частично совершён проход по пин коду точки прохода'; break
          case 'UNEXECUTED': this.humanType_ = 'Несовершённый проход по пин коду точки прохода'; break
          default: this.humanType_ = this.data_.reason
        } break
      }

      case 'ACCESS POINT UNBLOCKED': {
        switch (this.data_.type) {
          case 'ALLOWED': this.humanType_ = 'Разрешён проход через разблокированную точку прохода'; break
          case 'EXECUTED': this.humanType_ = 'Совершён проход через разблокированную точку прохода'; break
          case 'PARTIALLY EXECUTED': this.humanType_ = 'Частично совершён проход через разблокированную точку прохода'; break
          case 'UNEXECUTED': this.humanType_ = 'Несовершённый проход через разблокированную точку прохода'; break
          default: this.humanType_ = this.data_.reason
        }
        break
      }
      case 'DURESS PIN CODE': {
        switch (this.data_.type) {
          case 'ALLOWED': this.humanType_ = 'Разрешён проход по пин коду под принуждением'; break
          case 'EXECUTED': this.humanType_ = 'Совершён проход по пин коду под принуждением'; break
          case 'PARTIALLY EXECUTED': this.humanType_ = 'Частично совершён проход по пин коду под принуждением'; break
          case 'UNEXECUTED': this.humanType_ = 'Несовершённый проход по пин коду под принуждением'; break
          case 'FORBIDDEN': this.humanType_ = 'Доступ запрещён: попытка доступа по пин-коду под принуждением'; break
          default: this.humanType_ = this.data_.reason
        }
        break
      }
      case 'TEMPORARY ACCESS': {
        switch (this.data_.type) {
          case 'ALLOWED': this.humanType_ = 'Разрешён проход по временному пропуску'; break
          case 'EXECUTED': this.humanType_ = 'Совершён проход по временному пропуску'; break
          case 'PARTIALLY EXECUTED': this.humanType_ = 'Частично совершён проход по временному пропуску'; break
          case 'UNEXECUTED': this.humanType_ = 'Несовершённый проход по временному пропуску'; break
          default: this.humanType_ = this.data_.reason
        }
        break
      }
      case 'EXTERNAL RESOLUTION': {
        switch (this.data_.type) {
          case 'ALLOWED': this.humanType_ = 'Проход разрешён внешней системой'; break
          case 'EXECUTED': this.humanType_ = 'Совершён проход по разрешению внешней системы'; break
          case 'PARTIALLY EXECUTED': this.humanType_ = 'Частично совершён проход по разрешению внешней системы'; break
          case 'UNEXECUTED': this.humanType_ = 'Несовершённый проход по разрешению внешней системы'; break
          case 'FORBIDDEN': this.humanType_ = 'Доступ запрещён внешней системой'; break
          default: this.humanType_ = this.data_.reason
        }
        break
      }
      case 'CARD CONFIRM': {
        switch (this.data_.type) {
          case 'REQUEST': this.humanType_ = 'Запрос прохода через точку прохода по подтверждению картой'; break
          case 'ALLOWED': this.humanType_ = 'Проход разрешён картой'; break
          case 'EXECUTED': this.humanType_ = 'Совершён проход по разрешению картой'; break
          case 'UNEXECUTED': this.humanType_ = 'Несовершённый проход по разрешению картой'; break
          default: this.humanType_ = this.data_.reason
        }
        break
      }

      case 'CONFIRM BUTTON PRESSED': {
        switch (this.data_.type) {
          case 'ALLOWED': this.humanType_ = 'Разрешён проход по нажатию кнопки подтверждения'; break
          case 'EXECUTED': this.humanType_ = 'Совершён проход по нажатию кнопки подтверждения'; break
          case 'UNEXECUTED': this.humanType_ = 'Несовершённый проход по нажатию кнопки подтверждения'; break
          default: this.humanType_ = this.data_.reason
        }
        break
      }

      case 'SELF CARD CONFIRM': this.humanType_ = this.data_.type === 'FORBIDDEN' ? 'Доступ запрещен: невозможно подтвердить себя картой' : ''; break
      case 'LOW PRIVILEGE CARD CONFIRM': this.humanType_ = this.data_.type === 'FORBIDDEN' ? 'Доступ запрещен из-за никзких привилегий подтверждающей карты' : ''; break
      case 'BY SECURITY': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён охраной' : ''; break
      case 'BANNED': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён: пользователь заблокирован' : ''; break
      case 'NO ACCESS POINT': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён: не удалось идентифицировать точку прохода' : ''; break
      case 'REQUEST TIMEOUT': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён из-за долгой обработки запроса' : ''; break
      case 'NO PROFILE': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён из-за отсутствия профиля доступа' : ''; break
      case 'APB': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён из-за нарушения правил зонального контроля' : ''; break
      case 'NOT IN PROFILE': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён из-за нехватки прав доступа' : ''; break
      case 'NO SCHEDULE': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён из-за отсутствия расписания' : ''; break
      case 'NOT IN SCHEDULE': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён из-за попытки прохода вне расписания' : ''; break
      case 'NO CARD USER': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён для идентификатора не привязанного к пользователю' : ''; break
      case 'UNKNOWN CARD': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён для неизвестного идентификатора' : ''; break
      case 'LOW CARD PRIVILEGE': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён из-за низких привилегий идентификатора' : ''; break
      case 'CARD EXPIRED': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён из-за окончания срока действия идентификатора' : ''; break
      case 'WRONG PIN CODE': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён из-за неверного пин кода' : ''; break
      case 'ACCESS POINT BLOCKED': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён: точка прохода заблокирована' : ''; break
      case 'ACCESS POINT SIDE BLOCKED': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён: точка прохода частично заблокирована' : ''; break
      case 'DISPOSABLE CARDS FORBIDDEN': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ по разовым картам запрещён' : ''; break
      case 'INSUFFICIENT MULTIPLICITY': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён: недостаточное кол-во людей для прохода' : ''; break
      case 'ACCESS POINT GUARDED': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён: точка прохода на охране' : ''; break
      case 'CARD CONFIRM TIMEOUT': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён: время ожидания подтверждения картой истекло' : ''; break
      case 'EXTERNAL RESOLUTION TIMEOUT': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён: время ожидания подтверждения внешней системой истекло' : ''; break
      case 'AMBIGUOUS IDENTIFIER': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён: невозможно однозначно идентифицировать пользователя' : ''; break
      case 'USER MISMATCH': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён: несовпадение пользователя при верификации' : ''; break
      case 'MANTRAP BUSY': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён: шлюз занят' : ''; break
      case 'UNKNOWN CAR NUMBER': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён для неизвестного автомобильного номера' : ''; break
      case 'DIFFERENT USER': this.humanType_ = this.data_.type === 'FORBIDDEN' ? this.humanType_ = 'Доступ запрещён: карта или пин принадлежат другому пользователю' : ''; break
      default: this.humanType_ = this.data_.reason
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

  get card_confirm_link() {
    return this.data_.reason === 'UNKNOWN CARD'
      ? m('span', this.data_.confirming_card_code)
      : m(`a[href=/card/${this.data_.confirming_card_code}]`, { oncreate: m.route.link }, this.data_.confirming_card_code)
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
    if (this.data_.confirming_card_code) { ret.card_confirm_link = 'Карта подтверждающего:' }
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
  get from_side() { return this.data_.from_side }

  /** @type {string} */
  get user_type() { return this.data_.user_type }

  /** @type {string} */
  get confirming_card_code() { return this.data_.confirming_card_code }
}

export default AccessEventModel
