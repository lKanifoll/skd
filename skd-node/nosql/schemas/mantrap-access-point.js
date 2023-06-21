class MantrapAccessPointSchema {
  static getSchema() {
    return {
      default: {
        id: 'default',
        name: 'Стандартный',
        schema: {
          title: 'ТП шлюз',
          type: 'object',
          properties: {
            point: {
              type: 'string',
              enum: ['NORMAL', 'BLOCKED', 'BLOCKED_SIDE_A', 'BLOCKED_SIDE_B', 'UNBLOCKED', 'GUARDED'],
              enumName: ['Дежурный', 'Заблокирована', 'Заблокирована со стороны А', 'Заблокирована со стороны B', 'Разблокирована', 'На охране'],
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
            controller: {
              type: 'string',
              title: 'Контроллер',
              enum: [''],
              enumName: [''],
              'x-device-type': 'controller'
            },
            side_a: {
              type: 'object',
              title: 'Сторона A',
              properties: {
                side_a_terra: {
                  type: 'string',
                  'x-widget': 'terra',
                  title: 'Зона:Этаж:Здание:Внешняя'
                },
                side_a_apb: {
                  type: 'boolean',
                  title: 'Зональный контроль',
                  enum: [false, true],
                  enumName: ['Выключен', 'Включен'],
                },
                side_a_reader: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Считыватель',
                  'x-device-type': 'reader'
                },
                side_a_lock: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле замка',
                  'x-device-type': 'output'
                },
                side_a_open_sensor: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Датчик положения двери',
                  'x-device-type': 'input'
                },
                side_a_remote_button: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Кнопка удаленного открытия',
                  'x-device-type': 'input'
                },
                side_a_identification_method: {
                  type: 'string',
                  enum: ['card', 'card_and_pin', 'card_or_pin', 'bio', 'multi_factor'],
                  enumName: ['по идентификатору', 'по идентификатору и пин коду', 'по идентификатору или пин коду', 'по биометрии', 'многофакторная авторизация'],
                  title: 'Метод идентификации'
                },
              }
            },
            side_inner: {
              type: 'object',
              title: 'Внутри кабинки',
              properties: {
                side_inner_reader: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Считыватель',
                  'x-device-type': 'reader'
                },
                side_inner_open_sensor: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Датчик прохода',
                  'x-device-type': 'input'
                },
                access_confirmed_relay: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле подтверждения прохода',
                  'x-device-type': 'output'
                },
                busy_indication_relay: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле индикации занятости',
                  'x-device-type': 'output'
                },
                side_inner_identification_method: {
                  type: 'string',
                  enum: ['card', 'card_and_pin', 'card_or_pin', 'bio', 'multi_factor'],
                  enumName: ['по идентификатору', 'по идентификатору и пин коду', 'по идентификатору или пин коду', 'по биометрии', 'многофакторная авторизация'],
                  title: 'Метод идентификации'
                }
              }
            },
            side_b: {
              type: 'object',
              title: 'Сторона B',
              properties: {
                side_b_terra: {
                  type: 'string',
                  'x-widget': 'terra',
                  title: 'Зона:Этаж:Здание:Внешняя'
                },
                side_b_apb: {
                  type: 'boolean',
                  title: 'Зональный контроль',
                  enum: [false, true],
                  enumName: ['Выключен', 'Включен'],
                },
                side_b_reader: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Считыватель',
                  'x-device-type': 'reader'
                },
                side_b_lock: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле замка',
                  'x-device-type': 'reader'
                },
                side_b_open_sensor: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Датчик положения двери',
                  'x-device-type': 'input'
                },
                side_b_remote_button: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Кнопка удаленного открытия',
                  'x-device-type': 'input'
                },
                side_b_identification_method: {
                  type: 'string',
                  enum: ['card', 'card_and_pin', 'card_or_pin', 'bio', 'multi_factor'],
                  enumName: ['по идентификатору', 'по идентификатору и пин коду', 'по идентификатору или пин коду', 'по биометрии', 'многофакторная авторизация'],
                  title: 'Метод идентификации'
                },
              }
            },
            card_box: {
              type: 'object',
              title: 'Картоприемник',
              properties: {
                card_box_type: {
                  type: 'string',
                  enum: ['taking', 'returning'],
                  enumName: ['с забором карты', 'с возвратом карты'],
                  title: 'Тип'
                },
                side_b_card_box_reader: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Считыватель'
                },
                side_b_card_box_lock: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле забора/возврата'
                },
                side_b_card_box_sensor: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Датчик забора/возврата карты'
                }
              }
            },
            additional_params_list: {
              type: 'array',
              'x-widget': 'additional_params_list',
              items: [
                {
                  key: 'close_timeout',
                  type: 'number',
                  title: 'Время закрытия замка двери после локального открытия, сек.',
                  default: 5,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'remote_close_timeout',
                  type: 'number',
                  title: 'Время закрытия замка двери после удалённого открытия, сек.',
                  default: 5,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'door_hold_timeout',
                  type: 'number',
                  title: 'Максимальное время удержания двери, сек.',
                  default: 5,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'apb_cancel_timeout',
                  type: 'number',
                  title: 'Время действия ограничений зонального контроля, мин.',
                  default: 30,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'on_guard_set_by_code_timeout_sec',
                  type: 'number',
                  title: 'Задержка при постановке на охрану через код на считывателе, сек.',
                  default: 0,
                  'x-block': 'Время ожидания'
                },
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
                  key: 'bruteforce_block_timeout_min',
                  type: 'number',
                  title: 'Время блокировки двери после превышения лимита неудачных попыток доступа, мин.',
                  default: 2,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'low_privilege_access_confirmation_wait_time',
                  type: 'number',
                  title: 'Максимальное время ожидания подтверждения прохода кнопкой подтверждения, сек',
                  default: 20,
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
                  key: 'open_sensor_nc',
                  type: 'boolean',
                  title: 'Датчика прохода/проезда/положения двери нормально замкнутый',
                  default: true,
                  'x-block': 'Датчики'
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
                  default: false,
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
                  key: 'on_guard_automation_point',
                  type: 'boolean',
                  title: 'Точка прохода используется для автопостановки на охрану личной точки сотрудника',
                  default: false,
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
                {
                  key: 'low_privilege_access_confirmation',
                  type: 'boolean',
                  title: 'Разрешать проход с подтверждением при недостаточном уровне привилегий',
                  default: false,
                  'x-block': 'Доступ'
                },
                {
                  key: 'disposable_forbidden_on_side_a',
                  type: 'boolean',
                  title: 'Проход по разовым картам со стороны A запрещён',
                  default: false,
                  'x-block': 'Доступ'
                },
                {
                  key: 'disposable_forbidden_on_side_b',
                  type: 'boolean',
                  title: 'Проход по разовым картам со стороны B запрещён',
                  default: false,
                  'x-block': 'Доступ'
                },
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
      },
      '3_buttons': {
        id: '3_buttons',
        name: 'Три кнопки',
        schema: {
          title: 'ТП шлюз',
          type: 'object',
          properties: {
            point: {
              type: 'string',
              enum: ['NORMAL', 'BLOCKED', 'BLOCKED_SIDE_A', 'BLOCKED_SIDE_B', 'UNBLOCKED', 'GUARDED'],
              enumName: ['Дежурный', 'Заблокирована', 'Заблокирована со стороны А', 'Заблокирована со стороны B', 'Разблокирована', 'На охране'],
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
            controller: {
              type: 'string',
              title: 'Контроллер',
              enum: [''],
              enumName: [''],
              'x-device-type': 'controller'
            },
            side_a: {
              type: 'object',
              title: 'Сторона A',
              properties: {
                side_a_terra: {
                  type: 'string',
                  'x-widget': 'terra',
                  title: 'Зона:Этаж:Здание:Внешняя'
                },
                side_a_apb: {
                  type: 'boolean',
                  title: 'Зональный контроль',
                  enum: [false, true],
                  enumName: ['Выключен', 'Включен'],
                },
                side_a_reader: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Считыватель',
                  'x-device-type': 'reader'
                },
                side_a_lock: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле замка',
                  'x-device-type': 'output'
                },
                side_a_open_sensor: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Датчик положения двери',
                  'x-device-type': 'input'
                },
                side_a_remote_button: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Кнопка удаленного открытия',
                  'x-device-type': 'input'
                },
                side_a_identification_method: {
                  type: 'string',
                  enum: ['card', 'card_and_pin', 'card_or_pin', 'bio', 'multi_factor'],
                  enumName: ['по идентификатору', 'по идентификатору и пин коду', 'по идентификатору или пин коду', 'по биометрии', 'многофакторная авторизация'],
                  title: 'Метод идентификации'
                },
              }
            },
            side_inner: {
              type: 'object',
              title: 'Внутри кабинки',
              properties: {
                side_inner_reader: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Считыватель',
                  'x-device-type': 'reader'
                },
                side_inner_open_sensor: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Датчик прохода',
                  'x-device-type': 'input'
                },
                access_confirmed_relay: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле подтверждения прохода',
                  'x-device-type': 'output'
                },
                inside_remote_button: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Кнопка подтверждения',
                  'x-device-type': 'input'
                },
                busy_indication_relay: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле индикации занятости',
                  'x-device-type': 'output'
                },
                side_inner_identification_method: {
                  type: 'string',
                  enum: ['card', 'card_and_pin', 'card_or_pin', 'bio', 'multi_factor'],
                  enumName: ['по идентификатору', 'по идентификатору и пин коду', 'по идентификатору или пин коду', 'по биометрии', 'многофакторная авторизация'],
                  title: 'Метод идентификации'
                }
              }
            },
            side_b: {
              type: 'object',
              title: 'Сторона B',
              properties: {
                side_b_terra: {
                  type: 'string',
                  'x-widget': 'terra',
                  title: 'Зона:Этаж:Здание:Внешняя'
                },
                side_b_apb: {
                  type: 'boolean',
                  title: 'Зональный контроль',
                  enum: [false, true],
                  enumName: ['Выключен', 'Включен'],
                },
                side_b_reader: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Считыватель',
                  'x-device-type': 'reader'
                },
                side_b_lock: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле замка',
                  'x-device-type': 'reader'
                },
                side_b_open_sensor: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Датчик положения двери',
                  'x-device-type': 'input'
                },
                side_b_remote_button: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Кнопка удаленного открытия',
                  'x-device-type': 'input'
                },
                side_b_identification_method: {
                  type: 'string',
                  enum: ['card', 'card_and_pin', 'card_or_pin', 'bio', 'multi_factor'],
                  enumName: ['по идентификатору', 'по идентификатору и пин коду', 'по идентификатору или пин коду', 'по биометрии', 'многофакторная авторизация'],
                  title: 'Метод идентификации'
                },
              }
            },
            card_box: {
              type: 'object',
              title: 'Картоприемник',
              properties: {
                card_box_type: {
                  type: 'string',
                  enum: ['taking', 'returning'],
                  enumName: ['с забором карты', 'с возвратом карты'],
                  title: 'Тип'
                },
                side_b_card_box_reader: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Считыватель'
                },
                side_b_card_box_lock: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле забора/возврата'
                },
                side_b_card_box_sensor: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Датчик забора/возврата карты'
                }
              }
            },
            additional_params_list: {
              type: 'array',
              'x-widget': 'additional_params_list',
              items: [
                {
                  key: 'close_timeout',
                  type: 'number',
                  title: 'Время закрытия замка двери после локального открытия, сек.',
                  default: 5,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'remote_close_timeout',
                  type: 'number',
                  title: 'Время закрытия замка двери после удалённого открытия, сек.',
                  default: 5,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'door_hold_timeout',
                  type: 'number',
                  title: 'Максимальное время удержания двери, сек.',
                  default: 5,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'apb_cancel_timeout',
                  type: 'number',
                  title: 'Время действия ограничений зонального контроля, мин.',
                  default: 30,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'on_guard_set_by_code_timeout_sec',
                  type: 'number',
                  title: 'Задержка при постановке на охрану через код на считывателе, сек.',
                  default: 0,
                  'x-block': 'Время ожидания'
                },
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
                  key: 'bruteforce_block_timeout_min',
                  type: 'number',
                  title: 'Время блокировки двери после превышения лимита неудачных попыток доступа, мин.',
                  default: 2,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'low_privilege_access_confirmation_wait_time',
                  type: 'number',
                  title: 'Максимальное время ожидания подтверждения прохода кнопкой подтверждения, сек',
                  default: 20,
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
                  key: 'open_sensor_nc',
                  type: 'boolean',
                  title: 'Датчика прохода/проезда/положения двери нормально замкнутый',
                  default: true,
                  'x-block': 'Датчики'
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
                  default: false,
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
                  key: 'on_guard_automation_point',
                  type: 'boolean',
                  title: 'Точка прохода используется для автопостановки на охрану личной точки сотрудника',
                  default: false,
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
                {
                  key: 'low_privilege_access_confirmation',
                  type: 'boolean',
                  title: 'Разрешать проход с подтверждением при недостаточном уровне привилегий',
                  default: false,
                  'x-block': 'Доступ'
                },
                {
                  key: 'disposable_forbidden_on_side_a',
                  type: 'boolean',
                  title: 'Проход по разовым картам со стороны A запрещён',
                  default: false,
                  'x-block': 'Доступ'
                },
                {
                  key: 'disposable_forbidden_on_side_b',
                  type: 'boolean',
                  title: 'Проход по разовым картам со стороны B запрещён',
                  default: false,
                  'x-block': 'Доступ'
                },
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
      },
      legacy: {
        id: 'legacy',
        name: 'Устаревший',
        schema: {
          title: 'ТП шлюз',
          type: 'object',
          properties: {
            state: {
              type: 'string',
              enum: ['NORMAL', 'BLOCKED', 'BLOCKED_SIDE_A', 'BLOCKED_SIDE_B', 'UNBLOCKED', 'GUARDED'],
              enumName: ['Дежурный', 'Заблокирована', 'Заблокирована со стороны А', 'Заблокирована со стороны B', 'Разблокирована', 'На охране'],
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
            controller: {
              type: 'string',
              title: 'Контроллер',
              enum: [''],
              enumName: [''],
              'x-device-type': 'controller'
            },
            side_a: {
              type: 'object',
              title: 'Сторона A',
              properties: {
                side_a_terra: {
                  type: 'string',
                  'x-widget': 'terra',
                  title: 'Зона:Этаж:Здание:Внешняя'
                },
                side_a_apb: {
                  type: 'boolean',
                  title: 'Зональный контроль',
                  enum: [false, true],
                  enumName: ['Выключен', 'Включен'],
                },
                side_a_reader: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Считыватель',
                  'x-device-type': 'reader'
                },
                side_a_lock: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле замка',
                  'x-device-type': 'output'
                },
                side_a_open_sensor: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Датчик положения двери',
                  'x-device-type': 'input'
                },
                side_a_remote_button: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Кнопка удаленного открытия',
                  'x-device-type': 'input'
                },
                side_a_identification_method: {
                  type: 'string',
                  enum: ['card', 'card_and_pin', 'card_or_pin', 'bio', 'multi_factor'],
                  enumName: ['по идентификатору', 'по идентификатору и пин коду', 'по идентификатору или пин коду', 'по биометрии', 'многофакторная авторизация'],
                  title: 'Метод идентификации'
                },
              }
            },
            side_inner: {
              type: 'object',
              title: 'Внутри кабинки',
              properties: {
                side_inner_reader: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Считыватель',
                  'x-device-type': 'reader'
                },
                side_inner_open_sensor: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Датчик прохода',
                  'x-device-type': 'input'
                },
                access_confirmed_relay: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле подтверждения прохода',
                  'x-device-type': 'output'
                },
                busy_indication_relay: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле индикации занятости',
                  'x-device-type': 'output'
                },
                side_inner_identification_method: {
                  type: 'string',
                  enum: ['card', 'card_and_pin', 'card_or_pin', 'bio', 'multi_factor'],
                  enumName: ['по идентификатору', 'по идентификатору и пин коду', 'по идентификатору или пин коду', 'по биометрии', 'многофакторная авторизация'],
                  title: 'Метод идентификации'
                }
              }
            },
            side_b: {
              type: 'object',
              title: 'Сторона B',
              properties: {
                side_b_terra: {
                  type: 'string',
                  'x-widget': 'terra',
                  title: 'Зона:Этаж:Здание:Внешняя'
                },
                side_b_apb: {
                  type: 'boolean',
                  title: 'Зональный контроль',
                  enum: [false, true],
                  enumName: ['Выключен', 'Включен'],
                },
                side_b_reader: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Считыватель',
                  'x-device-type': 'reader'
                },
                side_b_lock: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле замка',
                  'x-device-type': 'reader'
                },
                side_b_open_sensor: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Датчик положения двери',
                  'x-device-type': 'input'
                },
                side_b_remote_button: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Кнопка удаленного открытия',
                  'x-device-type': 'input'
                },
                side_b_identification_method: {
                  type: 'string',
                  enum: ['card', 'card_and_pin', 'card_or_pin', 'bio', 'multi_factor'],
                  enumName: ['по идентификатору', 'по идентификатору и пин коду', 'по идентификатору или пин коду', 'по биометрии', 'многофакторная авторизация'],
                  title: 'Метод идентификации'
                },
              }
            },
            card_box: {
              type: 'object',
              title: 'Картоприемник',
              properties: {
                card_box_type: {
                  type: 'string',
                  enum: ['taking', 'returning'],
                  enumName: ['с забором карты', 'с возвратом карты'],
                  title: 'Тип'
                },
                side_b_card_box_reader: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Считыватель'
                },
                side_b_card_box_lock: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Реле забора/возврата'
                },
                side_b_card_box_sensor: {
                  type: 'string',
                  enum: [''],
                  enumName: [''],
                  title: 'Датчик забора/возврата карты'
                }
              }
            },
            additional_params_list: {
              type: 'array',
              'x-widget': 'additional_params_list',
              items: [
                {
                  key: 'close_timeout',
                  type: 'number',
                  title: 'Время закрытия замка двери после локального открытия, сек.',
                  default: 5,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'remote_close_timeout',
                  type: 'number',
                  title: 'Время закрытия замка двери после удалённого открытия, сек.',
                  default: 5,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'door_hold_timeout',
                  type: 'number',
                  title: 'Максимальное время удержания двери, сек.',
                  default: 5,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'apb_cancel_timeout',
                  type: 'number',
                  title: 'Время действия ограничений зонального контроля, мин.',
                  default: 30,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'on_guard_set_by_code_timeout_sec',
                  type: 'number',
                  title: 'Задержка при постановке на охрану через код на считывателе, сек.',
                  default: 0,
                  'x-block': 'Время ожидания'
                },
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
                  key: 'bruteforce_block_timeout_min',
                  type: 'number',
                  title: 'Время блокировки двери после превышения лимита неудачных попыток доступа, мин.',
                  default: 2,
                  'x-block': 'Время ожидания'
                },
                {
                  key: 'low_privilege_access_confirmation_wait_time',
                  type: 'number',
                  title: 'Максимальное время ожидания подтверждения прохода кнопкой подтверждения, сек',
                  default: 20,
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
                  key: 'open_sensor_nc',
                  type: 'boolean',
                  title: 'Датчика прохода/проезда/положения двери нормально замкнутый',
                  default: true,
                  'x-block': 'Датчики'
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
                  default: false,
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
                  key: 'on_guard_automation_point',
                  type: 'boolean',
                  title: 'Точка прохода используется для автопостановки на охрану личной точки сотрудника',
                  default: false,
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
                {
                  key: 'low_privilege_access_confirmation',
                  type: 'boolean',
                  title: 'Разрешать проход с подтверждением при недостаточном уровне привилегий',
                  default: false,
                  'x-block': 'Доступ'
                },
                {
                  key: 'disposable_forbidden_on_side_a',
                  type: 'boolean',
                  title: 'Проход по разовым картам со стороны A запрещён',
                  default: false,
                  'x-block': 'Доступ'
                },
                {
                  key: 'disposable_forbidden_on_side_b',
                  type: 'boolean',
                  title: 'Проход по разовым картам со стороны B запрещён',
                  default: false,
                  'x-block': 'Доступ'
                },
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

module.exports = MantrapAccessPointSchema