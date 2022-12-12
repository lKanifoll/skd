import m from 'mithril'
import AbstractAccessPoint from './abstract-access-point/abstract-access-point'
import genUuid from 'uuid/v1'
import AccessPointAlgorithms from "../algorithms/algorithms";

export default class LiftAccessPoint extends AbstractAccessPoint {
  get type() { return 'lift' }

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

  get point_devices() { return ['reader', 'access_confirmed_relay'] }

  addFloor() {
    const uuid = genUuid()
    if (!this.point.floors) this.point.floors = {}

    this.point.floors[uuid] = {
      access_point_uuid: this.point.uuid,
      uuid,
      name: '',
      zona: '',
      floor: '',
      button: '', // device
      busy_indication_relay: '', // device
      privilege: 1,
      control: false
    }
  }

  deleteFloor(event) {
    const element = event.target.closest('.access_point_floor')
    const uuid = element.getAttribute('data-floor')
    delete this.point.floors[uuid]
  }

  view() {
    return m('div', { class: 'access-point', id: `access-point:${this.point.uuid}` }, [
      this.html({ html: 'html_header' }),
      m('.access-point__body', [
        // this.html({ name: 'Режим работы', value: 'state', property: 'states', html: 'html_custom_select' }),
        // this.html({ name: 'Тип', value: 'type', html: 'html_types' }),
        // this.html({ name: 'Имя', key: 'name', html: 'html_input_string', placeholder: 'Введите имя точки' }),
        // this.html({ name: 'Уровень привилегий', key: 'privilege', type: 'integer', html: 'html_input_integer', placeholder: '0' }),
        // this.html({ name: 'Зона:Этаж:Здание', value: 'terra', html: 'html_input_terra' }),
        // this.html({ name: 'Метод идентификации', value: 'identification_method', property: 'identification_methods', html: 'html_custom_select' }),
        // this.html({ name: 'Контроллер', value: 'controller', html: 'html_controller' }),
        //
        // m('h6.access-point__sub-header', 'Устройства'),
        // this.html({ name: 'Считыватель', key: 'reader', device_type: 'reader', html: 'html_devices' }),
        // // this.html({ name: 'Весовая пластина', value: 'open_sensor', device_type: 'input', html: 'html_devices' }),
        // this.html({ name: 'Реле подтверждения прохода', key: 'access_confirmed_relay', device_type: 'lock', html: 'html_devices' }),
        //
        // this.html({ html: 'html_floors' }),
        //
        // this.html({ html: 'html_ext_params' }),
        // this.html({ text: 'Сохранить', method: 'save', class: 'btn-green btn-large width-100', html: 'html_btn' }),

        this.htmlRenderPointByAlgorithm(AccessPointAlgorithms[this.type][this.point.mode])
      ])
    ])
  }
}
