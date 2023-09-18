/**
 * AccessEvent model implementation
 * @module nosql/event
 * @see AccessEventModel
 */

const path = require('path')
const EventModel = require(path.join(__dirname, './event'))

/**
 * @class AccessEventModel represents access event model
 * @extends EventModel
 * @alias AccessEventModel
 */
class AccessEventModel extends EventModel
{

  static get EVENTS_DESCRIPTION() {
    return [
      { reason: 'ACCESS REQUEST', type: 'REQUEST', description: 'Запрос на доступ через точку прохода' },
      { reason: 'BUTTON PRESSED', type: 'REQUEST', description: 'Запрос прохода через точку прохода по нажатию кнопки' },
      { reason: 'REMOTE BUTTON PRESSED', type: 'REQUEST', description: 'Запрос прохода через точку прохода по нажатию кнопки удалённого открытия' },
      { reason: 'CARD CONFIRM', type: 'REQUEST', description: 'Запрос прохода через точку прохода по подтверждению картой' },

      { reason: 'ACCESS POINT', type: 'ALLOWED', description: 'Разрешён проход через личную точку прохода' },
      { reason: 'ACCESS PROFILE', type: 'ALLOWED', description: 'Разрешён проход по профилю доступа' },
      { reason: 'PIN CODE', type: 'ALLOWED', description: 'Разрешён проход по пин коду точки прохода' },
      { reason: 'BUTTON PRESSED', type: 'ALLOWED', description: 'Разрешён проход по нажатию кнопки' },
      { reason: 'REMOTE BUTTON PRESSED', type: 'ALLOWED', description: 'Разрешён проход по нажатию кнопки удалённого открытия' },
      { reason: 'ACCESS POINT UNBLOCKED', type: 'ALLOWED', description: 'Разрешён проход через разблокированную точку прохода' },
      { reason: 'DURESS PIN CODE', type: 'ALLOWED', description: 'Разрешён проход по пин коду под принуждением' },
      { reason: 'TEMPORARY ACCESS', type: 'ALLOWED', description: 'Разрешён проход по временному пропуску'},
      { reason: 'CONFIRM BUTTON PRESSED', type: 'ALLOWED', description: 'Разрешён проход по нажатию кнопки подтверждения' },
      { reason: 'EXTERNAL RESOLUTION', type: 'ALLOWED', description: 'Проход разрешён внешней системой' },
      { reason: 'CARD CONFIRM', type: 'ALLOWED', description: 'Проход разрешён картой' },

      { reason: 'ACCESS POINT', type: 'EXECUTED', description: 'Совершён проход через личную точку прохода' },
      { reason: 'ACCESS PROFILE', type: 'EXECUTED', description: 'Совершён проход по профилю доступа' },
      { reason: 'PIN CODE', type: 'EXECUTED', description: 'Совершён проход по пин коду точки прохода' },
      { reason: 'BUTTON PRESSED', type: 'EXECUTED', description: 'Совершён проход по нажатию кнопки' },
      { reason: 'REMOTE BUTTON PRESSED', type: 'EXECUTED', description: 'Совершён проход по нажатию кнопки удалённого открытия' },
      { reason: 'ACCESS POINT UNBLOCKED', type: 'EXECUTED', description: 'Совершён проход через разблокированную точку прохода' },
      { reason: 'DURESS PIN CODE', type: 'EXECUTED', description: 'Совершён проход по пин коду под принуждением' },
      { reason: 'TEMPORARY ACCESS', type: 'EXECUTED', description: 'Совершён проход по временному пропуску'},
      { reason: 'EXTERNAL RESOLUTION', type: 'EXECUTED', description: 'Совершён проход по разрешению внешней системы' },
      { reason: 'CARD CONFIRM', type: 'EXECUTED', description: 'Совершён проход по разрешению картой' },
      { reason: 'CONFIRM BUTTON PRESSED', type: 'EXECUTED', description: 'Совершён проход по нажатию кнопки подтверждения' },

      { reason: 'ACCESS POINT', type: 'PARTIALLY EXECUTED', description: 'Частично совершён проход через личную точку прохода' },
      { reason: 'ACCESS PROFILE', type: 'PARTIALLY EXECUTED', description: 'Частично совершён проход по профилю доступа' },
      { reason: 'PIN CODE', type: 'PARTIALLY EXECUTED', description: 'Частично совершён проход по пин коду точки прохода' },
      { reason: 'BUTTON PRESSED', type: 'PARTIALLY EXECUTED', description: 'Частично совершён проход по нажатию кнопки' },
      { reason: 'REMOTE BUTTON PRESSED', type: 'PARTIALLY EXECUTED', description: 'Частично совершён проход по нажатию кнопки удалённого открытия' },
      { reason: 'ACCESS POINT UNBLOCKED', type: 'PARTIALLY EXECUTED', description: 'Частично совершён проход через разблокированную точку прохода' },
      { reason: 'DURESS PIN CODE', type: 'PARTIALLY EXECUTED', description: 'Частично совершён проход по пин коду под принуждением' },
      { reason: 'TEMPORARY ACCESS', type: 'PARTIALLY EXECUTED', description: 'Частично совершён проход по временному пропуску'},
      { reason: 'EXTERNAL RESOLUTION', type: 'PARTIALLY EXECUTED', description: 'Частично совершён проход по разрешению внешней системы' },

      { reason: 'ACCESS POINT', type: 'UNEXECUTED', description: 'Несовершённый проход через личную точку прохода' },
      { reason: 'ACCESS PROFILE', type: 'UNEXECUTED', description: 'Несовершённый проход по профилю доступа' },
      { reason: 'PIN CODE', type: 'UNEXECUTED', description: 'Несовершённый проход по пин коду точки прохода' },
      { reason: 'BUTTON PRESSED', type: 'UNEXECUTED', description: 'Несовершённый проход по нажатию кнопки' },
      { reason: 'REMOTE BUTTON PRESSED', type: 'UNEXECUTED', description: 'Несовершённый проход по нажатию кнопки удалённого открытия' },
      { reason: 'ACCESS POINT UNBLOCKED', type: 'UNEXECUTED', description: 'Несовершённый проход через разблокированную точку прохода' },
      { reason: 'DURESS PIN CODE', type: 'UNEXECUTED', description: 'Несовершённый проход по пин коду под принуждением' },
      { reason: 'EXTERNAL RESOLUTION', type: 'UNEXECUTED', description: 'Несовершённый проход по разрешению внешней системы' },
      { reason: 'TEMPORARY ACCESS', type: 'UNEXECUTED', description: 'Несовершённый проход по временному пропуску'},
      { reason: 'CARD CONFIRM', type: 'UNEXECUTED', description: 'Несовершённый проход по разрешению картой' },
      { reason: 'CONFIRM BUTTON PRESSED', type: 'UNEXECUTED', description: 'Несовершённый проход по нажатию кнопки подтверждения' },

      { reason: 'BY SECURITY', type: 'FORBIDDEN', description: 'Доступ запрещён охраной' },
      { reason: 'BANNED', type: 'FORBIDDEN', description: 'Доступ запрещён: пользователь заблокирован' },
      { reason: 'NO ACCESS POINT', type: 'FORBIDDEN', description: 'Доступ запрещён: не удалось идентифицировать точку прохода' },
      { reason: 'REQUEST TIMEOUT', type: 'FORBIDDEN', description: 'Доступ запрещён из-за долгой обработки запроса' },
      { reason: 'NO PROFILE', type: 'FORBIDDEN', description: 'Доступ запрещён из-за отсутствия профиля доступа' },
      { reason: 'APB', type: 'FORBIDDEN', description: 'Доступ запрещён из-за нарушения правил зонального контроля' },
      { reason: 'NOT IN PROFILE', type: 'FORBIDDEN', description: 'Доступ запрещён из-за нехватки прав доступа' },
      { reason: 'NO SCHEDULE', type: 'FORBIDDEN', description: 'Доступ запрещён из-за отсутствия расписания' },
      { reason: 'NOT IN SCHEDULE', type: 'FORBIDDEN', description: 'Доступ запрещён из-за попытки прохода вне расписания' },
      { reason: 'NO CARD USER', type: 'FORBIDDEN', description: 'Доступ запрещён для идентификатора не привязанного к пользователю' },
      { reason: 'UNKNOWN CARD', type: 'FORBIDDEN', description: 'Доступ запрещён для неизвестного идентификатора' },
      { reason: 'LOW CARD PRIVILEGE', type: 'FORBIDDEN', description: 'Доступ запрещён из-за низких привилегий идентификатора' },
      { reason: 'CARD EXPIRED', type: 'FORBIDDEN', description: 'Доступ запрещён из-за окончания срока действия идентификатора' },
      { reason: 'WRONG PIN CODE', type: 'FORBIDDEN', description: 'Доступ запрещён из-за неверного пин кода' },
      { reason: 'ACCESS POINT BLOCKED', type: 'FORBIDDEN', description: 'Доступ запрещён: точка прохода заблокирована' },
      { reason: 'ACCESS POINT SIDE BLOCKED', type: 'FORBIDDEN', description: 'Доступ запрещён: точка прохода частично заблокирована' },
      { reason: 'DISPOSABLE CARDS FORBIDDEN', type: 'FORBIDDEN', description: 'Доступ по разовым картам запрещён' },
      { reason: 'DURESS PIN CODE', type: 'FORBIDDEN', description: 'Доступ запрещён: попытка доступа по пин-коду под принуждением' },
      { reason: 'INSUFFICIENT MULTIPLICITY', type: 'FORBIDDEN', description: 'Доступ запрещён: недостаточное кол-во людей для прохода' },
      { reason: 'ACCESS POINT GUARDED', type: 'FORBIDDEN', description: 'Доступ запрещён: точка прохода на охране' },
      { reason: 'EXTERNAL RESOLUTION', type: 'FORBIDDEN', description: 'Доступ запрещён внешней системой' },
      { reason: 'LOW PRIVILEGE CARD CONFIRM', type: 'FORBIDDEN', description: 'Доступ запрещен из-за низких привилегий подтверждающей карты' },
      { reason: 'SELF CARD CONFIRM', type: 'FORBIDDEN', description: 'Доступ запрещен: невозможно подтвердить себя картой' },
      { reason: 'CARD CONFIRM TIMEOUT', type: 'FORBIDDEN', description: 'Доступ запрещён: время ожидания подтверждения картой истекло' },
      { reason: 'EXTERNAL RESOLUTION TIMEOUT', type: 'FORBIDDEN', description: 'Доступ запрещён: время ожидания подтверждения внешней системой истекло' },
      { reason: 'AMBIGUOUS IDENTIFIER', type: 'FORBIDDEN', description: 'Доступ запрещён: невозможно однозначно идентифицировать пользователя' },
      { reason: 'USER MISMATCH', type: 'FORBIDDEN', description: 'Доступ запрещён: несовпадение пользователя при верификации' },
      { reason: 'MANTRAP BUSY', type: 'FORBIDDEN', description: 'Доступ запрещён: шлюз занят' },
      { reason: 'UNKNOWN CAR NUMBER', type: 'FORBIDDEN', description: 'Доступ запрещён для неизвестного автомобильного номера' },
      { reason: 'DIFFERENT USER', type: 'FORBIDDEN', description: 'Доступ запрещён: карта или пин принадлежат другому пользователю' },
    ]
  }

  static get TYPE() { return 'access' }

  constructor(params) {
    super(params)
    if (this.data_.card_privilege) { this.data_.card_privilege = Number.parseInt(this.data_.card_privilege, 10) }
    if (this.data_.access_point_privilege) { this.data_.access_point_privilege = Number.parseInt(this.data_.access_point_privilege, 10) }
    if (this.data_.request_ts) { this.data_.request_ts = Number.parseInt(this.data_.request_ts, 10) }
    if (this.data_.response_ts) { this.data_.response_ts = Number.parseInt(this.data_.response_ts, 10) }
  }
}

module.exports = AccessEventModel
