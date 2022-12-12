import m from 'mithril'
import AbstractAccessPoint from './abstract-access-point/abstract-access-point'
import AccessPointAlgorithms from '../algorithms/algorithms'

export default class SingleAccessPoint extends AbstractAccessPoint {
  static get defaultProperties() {
    return ['uuid', 'name', 'privilege', 'state', 'mode', 'type',
      'reader', 'button', 'lock', 'open_sensor', 'remote_button',
      'terra', 'identification_method']
  }

  get type() { return 'single' }

  get header() {
    return ['state', 'type', 'name', 'privilege', 'terra', 'identification_method', 'controller']
  }

  get states() {
    return {
      NORMAL: 'Дежурный',
      BLOCKED: 'Заблокирована',
      BLOCKED_SIDE_A: 'Считыватель заблокирован',
      BLOCKED_SIDE_B: 'Кнопка заблокирована',
      UNBLOCKED: 'Разблокирована',
      GUARDED: 'На охране'
    }
  }
  
  get point_devices() { return ['reader', 'lock', 'open_sensor', 'button', 'remote_button'] }

  view() {
    // console.log('AccessPointAlgorithms', AccessPointAlgorithms)
    // console.log('AccessPointAlgorithms', AccessPointAlgorithms[this.type])
    // console.log('this.algorithms', this.algorithms)
    return m('div', { class: 'access-point', id: `access-point:${this.point.uuid}` }, [
      this.html({ html: 'html_header' }),
      m('.access-point__body', [
        // this.html({ name: 'Режим работы', value: 'state', property: 'states', html: 'html_custom_select' }),
        //
        // this.html({ name: 'Алгоритм', key: 'mode', property: 'algorithms', html: 'html_mode' }),
        //
        // this.html({ name: 'Тип', value: 'type', html: 'html_types' }),
        // this.html({ name: 'Имя', key: 'name', html: 'html_input_string', placeholder: 'Введите имя точки' }),
        // this.html({ name: 'Уровень привилегий', key: 'privilege', type: 'integer', html: 'html_input_integer', placeholder: '0' }),
        // this.html({ name: 'Зона:Этаж:Здание', value: 'terra', html: 'html_input_terra' }),
        // this.html({ name: 'Метод идентификации', value: 'identification_method', property: 'identification_methods', html: 'html_custom_select' }),
        // this.html({ name: 'Контроллер', value: 'controller', html: 'html_controller' }),
        //
        // m('h6.access-point__sub-header', 'Устройства'),
        // this.html({ name: 'Считыватель', key: 'reader', device_type: 'reader', html: 'html_devices' }),
        // this.html({ name: 'Кнопка', key: 'button', device_type: 'input', html: 'html_devices' }),
        // this.html({ name: 'Реле замка', key: 'lock', device_type: 'lock', html: 'html_devices' }),
        // this.html({ name: 'Датчик положения двери', key: 'open_sensor', device_type: 'input', html: 'html_devices' }),
        // this.html({ name: 'Кнопка удаленного открытия', key: 'remote_button', device_type: 'input', html: 'html_devices' }),
        // this.html({ html: 'html_ext_params' }),
        // this.html({ text: 'Сохранить', method: 'save', class: 'btn-green btn-large width-100', html: 'html_btn' }),

        this.htmlRenderPointByAlgorithm(AccessPointAlgorithms[this.type][this.point.mode])
      ])
    ])
  }
}
