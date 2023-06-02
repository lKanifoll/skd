export default class DoubleAccessPointSchema {
  getSchema() {
    return {
      title: 'ТП двусторонняя',
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['NORMAL', 'BLOCKED', 'BLOCKED_SIDE_A', 'BLOCKED_SIDE_B', 'UNBLOCKED', 'GUARDED'],
          enumName: ['Дежурный', 'Заблокирована', 'Считыватель заблокирован', 'Кнопка заблокирована', 'Разблокирована', 'На охране'],
          title: 'Режим работы'
        },
        type: {
          type: 'string',
          enum: ['double', 'single', 'turnstile', 'turnstile_with_card_box', 'mantrap', 'barrier', 'lift'],
          enumName: ['Двусторонняя', 'Односторонняя', 'Турникет', 'Турникет с картоприёмником', 'Шлюз', 'Шлагбаум', 'Лифт'],
          title: 'Тип',
          disabled: true
        },
        algorithm: {
          type: 'string',
          enum: [''],
          enumName: [''],
          title: 'Алгоритм',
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
        lock: {
          type: 'string',
          enum: [''],
          enumName: [''],
          title: 'Реле замка'
        },
        open_sensor: {
          type: 'string',
          enum: [''],
          enumName: [''],
          title: 'Датчик положения двери'
        },
        remote_button: {
          type: 'string',
          enum: [''],
          enumName: [''],
          title: 'Кнопка удаленного открытия'
        },
        controller: {
          type: 'string',
          title: 'Контроллер',
          enum: [''],
          enumName: [''],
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
            side_a_reader: {
              type: 'string',
              enum: [''],
              enumName: [''],
              title: 'Считыватель'
            },
            side_a_apb: {
              type: 'boolean',
              title: 'СчитывЗональный контроль ->'
            },
            side_a_identification_method: {
              type: 'string',
              enum: ['card', 'card_and_pin', 'card_or_pin', 'bio', 'multi_factor'],
              enumName: ['по идентификатору', 'по идентификатору и пин коду', 'по идентификатору или пин коду', 'по биометрии', 'многофакторная авторизация'],
              title: 'Метод идентификации'
            },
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
            side_b_reader: {
              type: 'string',
              enum: [''],
              enumName: [''],
              title: 'Считыватель'
            },
            side_b_apb: {
              type: 'boolean',
              title: 'СчитывЗональный контроль ->'
            },
            side_b_identification_method: {
              type: 'string',
              enum: ['card', 'card_and_pin', 'card_or_pin', 'bio', 'multi_factor'],
              enumName: ['по идентификатору', 'по идентификатору и пин коду', 'по идентификатору или пин коду', 'по биометрии', 'многофакторная авторизация'],
              title: 'Метод идентификации'
            },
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
