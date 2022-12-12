import m from 'mithril'
import AbstractAccessPoint from './abstract-access-point/abstract-access-point'
import AccessPointAlgorithms from '../algorithms/algorithms'

export default class BarrierAccessPoint extends AbstractAccessPoint {
  static get defaultProperties() {
    return ['uuid', 'name', 'privilege', 'state', 'mode', 'type',
      'up_lock', 'down_lock', 'open_sensor', 'remote_button',
      'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method', 'side_a_sensor',
      'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method', 'side_b_sensor',
      'inside_remote_button', 'deny_remote_button'
    ]
  }

  get type() { return 'barrier' }

  get point_devices() {
    return [
      'remote_button', 'inside_remote_button', 'deny_remote_button', 'up_lock', 'down_lock', 'open_sensor',
      'side_a_reader',
      'side_b_reader'
    ]
  }

  // TODO проверить 'side_a_sensor', 'side_b_sensor', где онии используются в шлакбауме, их не удалось найти, но они есть по умолчанию в старой версии

  get identification_methods() {
    return {
      card: 'по карте',
      card_and_pin: 'по карте и пин коду',
      card_or_pin: 'по карте или пин коду',
      lpr: 'по номеру',
      lpr_and_card: 'по номеру и карте',
      lpr_or_card: 'по номеру или карте',
      bio: 'по биометрии',
      multi_factor: 'многофакторная авторизация'
    }
  }

  view() {
    return m('div', { class: 'access-point', id: `access-point:${this.point.uuid}` }, [
      this.html({ html: 'html_header' }),
      m('.access-point__body', [
        // this.html({ name: 'Режим работы', value: 'state', property: 'states', html: 'html_custom_select' }),
        // this.html({ name: 'Тип', value: 'type', html: 'html_types' }),
        // this.html({ name: 'Имя', key: 'name', html: 'html_input_string', placeholder: 'Введите имя точки' }),
        // this.html({ name: 'Уровень привилегий', key: 'privilege', type: 'integer', html: 'html_input_integer', placeholder: '0' }),
        // this.html({ name: 'Контроллер', value: 'controller', html: 'html_controller' }),
        //
        // this.html({ name: 'Кнопка удалённого открытия', key: 'remote_button', device_type: 'input', html: 'html_devices' }),
        // this.html({ name: 'Кнопка подтверждения', key: 'inside_remote_button', device_type: 'input', html: 'html_devices' }),
        // this.html({ name: 'Кнопка запрета', key: 'deny_remote_button', device_type: 'input', html: 'html_devices' }),
        // this.html({ name: 'Реле подъёма', key: 'up_lock', device_type: 'input', html: 'html_devices' }),
        // this.html({ name: 'Реле опускания', key: 'down_lock', device_type: 'input', html: 'html_devices' }),
        // this.html({ name: 'Датчик проезда', key: 'open_sensor', device_type: 'input', html: 'html_devices' }),
        //
        // m('h6.access-point__sub-header', 'Сторона А'),
        // this.html({ name: 'Зона:Этаж:Здание', value: 'side_a_terra', html: 'html_input_terra' }),
        // this.html({ name: 'Считыватель', key: 'side_a_reader', device_type: 'reader', html: 'html_devices' }),
        // this.html({ name: 'Устройство распознавания номеров', value: 'side_a_lpr', html: 'html_lpr' }),
        // this.html({ name: 'Зональный контроль', name_strong: this.getZoneControll('side_a_terra'), key: 'side_a_apb', html: 'html_select_boolean', true: 'Включен', false: 'Выключен' }),
        // this.html({ name: 'Метод идентификации', value: 'side_a_identification_method', property: 'identification_methods', html: 'html_custom_select' }),
        //
        // m('h6.access-point__sub-header', 'Сторона B'),
        // this.html({ name: 'Зона:Этаж:Здание', value: 'side_b_terra', html: 'html_input_terra' }),
        // this.html({ name: 'Считыватель', key: 'side_b_reader', device_type: 'reader', html: 'html_devices' }),
        // this.html({ name: 'Устройство распознавания номеров', value: 'side_b_lpr', html: 'html_lpr' }),
        // this.html({ name: 'Зональный контроль', name_strong: this.getZoneControll('side_b_terra'), key: 'side_b_apb', html: 'html_select_boolean', true: 'Включен', false: 'Выключен' }),
        // this.html({ name: 'Метод идентификации', value: 'side_b_identification_method', property: 'identification_methods', html: 'html_custom_select' }),
        //
        // this.html({ html: 'html_ext_params' }),
        // this.html({ text: 'Сохранить', method: 'save', class: 'btn-green btn-large width-100', html: 'html_btn' })

        this.htmlRenderPointByAlgorithm(AccessPointAlgorithms[this.type][this.point.mode])
      ])
    ])
  }
}
