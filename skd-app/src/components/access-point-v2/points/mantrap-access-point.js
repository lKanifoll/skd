import m from 'mithril'
import AbstractAccessPoint from './abstract-access-point/abstract-access-point'
import AccessPointAlgorithms from '../algorithms/algorithms'

export default class MantrapAccessPoint extends AbstractAccessPoint {
  static get defaultProperties() {
    return ['uuid', 'name', 'privilege', 'state', 'mode', 'type',
      'lock', 'open_sensor', 'remote_button',
      'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button',
      'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button',
      'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor', 'card_box_type',
      'side_inner_reader', 'side_inner_open_sensor', 'side_inner_identification_method',
      'busy_indication_relay', 'access_confirmed_relay'
    ]
  }

  get type() { return 'mantrap' }

  get modes() {
    return {
      default: 'Стандартный',
      '3_buttons': '3 кнопки',
      legacy: 'Устаревший'
    }
  }

  get point_devices() {
    return [
      'side_a_reader', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button',
      'side_inner_reader', 'side_inner_open_sensor', 'access_confirmed_relay', 'busy_indication_relay',
      'side_b_reader', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button',
      'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor'
    ]
  }

  view() {
    return m('div', { class: 'access-point', id: `access-point:${this.point.uuid}` }, [
      this.html({ html: 'html_header' }),
      m('.access-point__body', [
        // this.html({ name: 'Режим работы', value: 'state', property: 'states', html: 'html_custom_select' }),
        // this.html({ name: 'Тип', value: 'type', html: 'html_types' }),
        // this.html({ name: 'Алгоритм', value: 'mode', property: 'modes', html: 'html_custom_select' }),
        // this.html({ name: 'Имя', key: 'name', html: 'html_input_string', placeholder: 'Введите имя точки' }),
        // this.html({ name: 'Уровень привилегий', key: 'privilege', type: 'integer', html: 'html_input_integer', placeholder: '0' }),
        // this.html({ name: 'Контроллер', value: 'controller', html: 'html_controller' }),
        //
        // m('h6.access-point__sub-header', 'Сторона А'),
        // this.html({ name: 'Зона:Этаж:Здание', value: 'side_a_terra', html: 'html_input_terra' }),
        // this.html({ name: 'Зональный контроль', name_strong: this.getZoneControll('side_a_terra'), key: 'side_a_apb', html: 'html_select_boolean', true: 'Включен', false: 'Выключен' }),
        // this.html({ name: 'Считыватель', key: 'side_a_reader', device_type: 'reader', html: 'html_devices' }),
        // this.html({ name: 'Реле замка', key: 'side_a_lock', device_type: 'lock', html: 'html_devices' }),
        // this.html({ name: 'Датчик прохода', key: 'side_a_open_sensor', device_type: 'input', html: 'html_devices' }),
        // this.html({ name: 'Кнопка удалённого открытия', key: 'side_a_remote_button', device_type: 'input', html: 'html_devices' }),
        // this.html({ name: 'Метод идентификации', key: 'side_a_identification_method', property: 'identification_methods', html: 'html_custom_select' }),
        //
        // m('h6.access-point__sub-header', 'Внутри кабинки'),
        // this.html({ name: 'Считыватель', key: 'side_inner_reader', device_type: 'reader', html: 'html_devices' }),
        // this.html({ name: 'Датчик прохода', key: 'side_inner_open_sensor', device_type: 'input', html: 'html_devices' }),
        // this.html({ name: 'Реле подтверждения прохода', key: 'access_confirmed_relay', device_type: 'lock', html: 'html_devices' }),
        // this.html({ name: 'Реле индикации занятости', key: 'busy_indication_relay', device_type: 'lock', html: 'html_devices' }),
        // this.html({ name: 'Метод идентификации', value: 'side_inner_identification_method', property: 'identification_methods', html: 'html_custom_select' }),
        //
        // m('h6.access-point__sub-header', 'Сторона Б'),
        // this.html({ name: 'Зона:Этаж:Здание', value: 'side_b_terra', html: 'html_input_terra' }),
        // this.html({ name: 'Зональный контроль', name_strong: this.getZoneControll('side_b_terra'), key: 'side_b_apb', html: 'html_select_boolean', true: 'Включен', false: 'Выключен' }),
        // this.html({ name: 'Считыватель', key: 'side_b_reader', device_type: 'reader', html: 'html_devices' }),
        // this.html({ name: 'Реле замка', key: 'side_b_lock', device_type: 'lock', html: 'html_devices' }),
        // this.html({ name: 'Датчик прохода', key: 'side_b_open_sensor', device_type: 'input', html: 'html_devices' }),
        // this.html({ name: 'Кнопка удалённого открытия', key: 'side_b_remote_button', device_type: 'input', html: 'html_devices' }),
        // this.html({ name: 'Метод идентификации', value: 'side_b_identification_method', property: 'identification_methods', html: 'html_custom_select' }),
        //
        // m('h6.access-point__sub-header', 'Картоприёмник'),
        // this.html({ name: 'Тип', value: 'card_box_type', property: 'card_box_types', html: 'html_custom_select' }),
        // this.html({ name: 'Считыватель', key: 'side_b_card_box_reader', device_type: 'reader', html: 'html_devices' }),
        // this.html({ name: 'Реле забора/возврата', key: 'side_b_card_box_lock', device_type: 'lock', html: 'html_devices' }),
        // this.html({ name: 'Датчик забора/возврата карты', key: 'side_b_card_box_sensor', device_type: 'input', html: 'html_devices' }),
        //
        // this.html({ html: 'html_ext_params' }),
        // this.html({ text: 'Сохранить', method: 'save', class: 'btn-green btn-large width-100', html: 'html_btn' })

        this.htmlRenderPointByAlgorithm(AccessPointAlgorithms[this.type][this.point.mode])
      ])
    ])
  }
}
