class LiftAccessPointSchema {
  static getSchema() {
    return {
      default: {
        id: 'default',
        name: 'Стандартный',
        schema: {
          title: 'ТП лифт',
          type: 'object',
          properties: {
            state: {
              type: 'string',
              enum: ['NORMAL', 'BLOCKED_SIDE_A', 'UNBLOCKED', 'GUARDED'],
              enumName: ['Дежурный', 'Считыватель заблокирован', 'Разблокирована', 'На охране'],
              title: 'Режим работы'
            },
            type: {
              type: 'string',
              enum: ['double', 'single', 'turnstile', 'turnstile_with_card_box', 'mantrap', 'barrier', 'lift'],
              enumName: ['Двусторонняя', 'Односторонняя', 'Турникет', 'Турникет с картоприёмником', 'Шлюз', 'Шлагбаум', 'Лифт'],
              title: 'Тип',
              disabled: true
            },
            name: {
              type: 'string',
              title: 'Имя',
            },
            privilege: {
              type: 'number',
              default: 0,
              title: 'Уровень привилегий'
            },
            terra: {
              type: 'string',
              'x-widget': 'terra',
              title: 'Зона:Этаж:Здание:Внешняя'
            },
            identification_method: {
              type: 'string',
              enum: ['card', 'card_and_pin', 'card_or_pin', 'bio', 'multi_factor'],
              enumName: ['по идентификатору', 'по идентификатору и пин коду', 'по идентификатору или пин коду', 'по биометрии', 'многофакторная авторизация'],
              title: 'Метод идентификации'
            },
            controller: {
              type: 'string',
              title: 'Контроллер',
              'x-widget': 'select',
              'x-device': 'controller'
            },
            devices: {
              type: 'object',
              title: 'Устройствa',
              properties: {
                reader: {
                  type: 'string',
                  'x-widget': 'select',
                  title: 'Считыватель',
                  'x-device-type': 'reader'
                },
              }
            },
            floor_params_list: {
              type: 'array',
              'x-widget': 'floor_params_list',
              items: {
                name: {
                  type: 'string',
                  title: 'Название этажа',
                },
                floor: {
                  type: 'number',
                  title: 'Номер этажа',
                },
                privilege: {
                  type: 'number',
                  default: 1,
                  title: 'Уровень привилегий'
                },
                control: {
                  type: 'boolean',
                  title: 'Контроль',
                  default: true,
                  enum: [true, false],
                  enumName: ['Включен', 'Выключен'],
                },
                button: {
                  type: 'string',
                  title: 'Кнопка этажа',
                  'x-widget': 'select',
                  'x-device-type': 'output'
                },
                busy_indication_relay: {
                  type: 'string',
                  title: 'Реле индикации',
                  'x-widget': 'select',
                  'x-device-type': 'output'
                },
              }
            },
            floors: {
              title: 'Этажи',
              type: 'object',
              properties: {}
            },
            additional_params_list: {
              type: 'array',
              'x-widget': 'additional_params_list',
              items: [
                {
                  key: 'external_access_confirmation_timeout_sec',
                  type: 'number',
                  title: 'Максимальное время ожидания подтверждения прохода внешней системой, сек.',
                  default: 3,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'access_with_card_confirmation_timeout',
                  type: 'number',
                  title: 'Максимальное время ожидания подтверждения прохода картой, сек.',
                  default: 3,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'reader_activation_sound',
                  type: 'boolean',
                  title: 'Звуковая индикация срабатывания считывателя',
                  default: true,
                  'x-block': 'Считыватели'
                },
                {
                  key: 'reader_activation_light',
                  type: 'boolean',
                  title: 'Световая индикация срабатывания считывателя',
                  default: true,
                  'x-block': 'Считыватели'
                },
                {
                  key: 'pin_code',
                  type: 'string',
                  title: 'Пин код точки прохода',
                  default: '',
                  'x-block': 'Считыватели'
                },
                {
                  key: 'max_forbidden_attempts',
                  type: 'number',
                  title: 'Количество неудачных попыток входа подряд до блокировки (0 - не ограничено)',
                  default: 0,
                  'x-block': 'Доступ'
                },
                {
                  key: 'offline_exit',
                  type: 'boolean',
                  title: 'Разрешить аварийный выход при потере связи',
                  default: true,
                  'x-block': 'Доступ'
                },
                {
                  key: 'duress_access_forbidden',
                  type: 'boolean',
                  title: 'Проход под принуждением запрещён',
                  default: false,
                  'x-block': 'Доступ'
                },
                {
                  key: 'access_multiplicity',
                  type: 'number',
                  title: 'Кол-во человек необходимое для прохода',
                  default: 1,
                  'x-block': 'Доступ'
                },
                {
                  key: 'external_access_confirmation',
                  type: 'string',
                  enum: ['NEVER', 'ALWAYS', 'ENOUGH_PRIVILEGE', 'NOT_ENOUGH_PRIVILEGE'],
                  enumName: ['Нет', 'Всегда', 'При достаточном уровне привилегий', 'При недостаточном уровне привилегий'],
                  title: 'Подтверждение прохода внешней системой',
                  default: 'NEVER',
                  'x-block': 'Доступ'
                },
                {
                  key: 'confirm_access_after_external_timeout',
                  type: 'boolean',
                  title: 'Разрешать доступ после истечения времени ожидания внешнего подтверждения',
                  default: false,
                  'x-block': 'Доступ'
                },
                {
                  key: 'pin_code_additional_privilege',
                  type: 'number',
                  title: 'Величина добавочного уровня привилегий пин кода',
                  default: 0,
                  'x-block': 'Доступ'
                },
                {
                  key: 'access_with_card_confirmation',
                  type: 'string',
                  enum: ['NEVER', 'ALWAYS', 'ENOUGH_PRIVILEGE', 'NOT_ENOUGH_PRIVILEGE'],
                  enumName: ['Нет', 'Всегда', 'При достаточном уровне привилегий', 'При недостаточном уровне привилегий'],
                  title: 'Проход с подтверждением картой',
                  default: 'NEVER',
                  'x-block': 'Доступ'
                },
                // {
                //   key: 'low_privilege_access_confirmation',
                //   type: 'string',
                //   enum: ['NEVER', 'ALWAYS', 'ENOUGH_PRIVILEGE', 'NOT_ENOUGH_PRIVILEGE'],
                //   enumName: ['Нет', 'Всегда', 'При достаточном уровне привилегий', 'При недостаточном уровне привилегий'],
                //   default: 'NEVER',
                //   title: 'Проход с подтверждением кнопкой',
                //   'x-block': 'Доступ'
                // },
              ]
            },
            additional_params: {
              title: 'Дополнительные параметры',
              type: 'object',
              properties: {}
            }
          },
          required: []
        }
      }
    }
  }
}

module.exports = LiftAccessPointSchema