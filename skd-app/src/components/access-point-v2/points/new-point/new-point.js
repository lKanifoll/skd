import m from 'mithril'
import genUuid from 'uuid/v1'
import AbstractAccessPoint from '../abstract-access-point/abstract-access-point'

class NewPoint extends AbstractAccessPoint {
  oninit(vnode) {
    this.vnode.getPointsData = vnode.attrs.getPointsData // Нужно получить списк имен всех точек
    this.vnode.reloadPoints = vnode.attrs.reloadPoints
    this.vnode.changeShownElements = vnode.attrs.changeShownElements
  }

  hideNewPointBlock(event = false) {
    const element = document.querySelector('.access-points-new-point')
    if (!event && element) {
      element.style.display = 'none'
      return
    }
    if (element && (event.target.classList.contains('access-points-new-point') || event.target.classList.contains('fa-times'))) {
      element.style.display = 'none'
      this.clearNewPoint()
    }
  }

  clearNewPoint() {
    this.point = { uuid: genUuid(), type: 'single', name: '', privilege: 1, state: 'NORMAL' }
  }

  view() {
    return m('.access-points-new-point', {
      onclick: event => {
        this.hideNewPointBlock(event)
      }
    },
    m('.access-points-new-point__block', [
      m('.access-point__header', [
        m('h5.access-point__header-name', 'Новая точка прохода'),
        this.html({ method: 'hideNewPointBlock', class: 'btn-icon fa fa-times', html: 'html_btn_icon' })
      ]),
      // this.html({ html: 'html_header_new_point' }),
      m('.access-points-new-point__content', [
        this.html({ name: 'Имя', key: 'name', html: 'html_input_string', placeholder: 'Имя точки' }),
        this.html({ name: 'Тип', value: 'type', html: 'html_types' }),
        this.html({ name: 'Режим работы', value: 'state', property: 'states', html: 'html_custom_select' }),
        this.html({ name: 'Уровень привилегий', key: 'privilege', type: 'integer', html: 'html_input_integer', placeholder: '0' }),
        this.html({ text: 'Создать', method: 'create', class: 'btn-green btn-large width-100 margin-top-10', html: 'html_btn' }),
      ])
    ]))
  }

  get point_keys() {
    return {
      single: this.singleDefaultProperties,
      double: this.doubleDefaultProperties,
      turnstile: this.turnstileDefaultProperties,
      turnstile_with_card_box: this.turnstileWithCardBoxDefaultProperties,
      mantrap: this.mantrapDefaultProperties,
      barrier: this.barrierDefaultProperties,
      lift: this.liftDefaultProperties
    }
  }

  newPointSetDefaultValues() {
    const point_keys = this.point_keys[this.point.type]
    for (const key of point_keys) {
      if (!this.point[key]) this.point[key] = this.defaultValues[key]
    }
    delete this.point.new_point
  }

  get singleDefaultProperties() {
    return ['uuid', 'name', 'privilege', 'state', 'mode', 'type',
      'reader', 'button', 'lock', 'open_sensor', 'remote_button',
      'terra', 'identification_method']
  }

  get liftDefaultProperties() {
    return ['uuid', 'name', 'privilege', 'state', 'mode', 'type', 'floors',
      'reader', 'access_confirmed_relay',
      'terra', 'identification_method']
  }

  get doubleDefaultProperties() {
    return ['uuid', 'name', 'privilege', 'state', 'mode', 'type',
      'lock', 'open_sensor', 'remote_button',
      'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method',
      'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method']
  }

  get turnstileDefaultProperties() {
    return ['uuid', 'name', 'privilege', 'state', 'mode', 'type',
      'lock', 'open_sensor', 'remote_button',
      'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button',
      'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button'
    ]
  }

  get turnstileWithCardBoxDefaultProperties() {
    return ['uuid', 'name', 'privilege', 'state', 'mode', 'type',
      'lock', 'open_sensor', 'remote_button',
      'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button',
      'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button',
      'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor', 'card_box_type'
    ]
  }

  get mantrapDefaultProperties() {
    return ['uuid', 'name', 'privilege', 'state', 'mode', 'type',
      'lock', 'open_sensor', 'remote_button',
      'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button',
      'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button',
      'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor', 'card_box_type',
      'side_inner_reader', 'side_inner_open_sensor', 'side_inner_identification_method',
      'busy_indication_relay', 'access_confirmed_relay'
    ]
  }

  get barrierDefaultProperties() {
    return ['uuid', 'name', 'privilege', 'state', 'mode', 'type',
      'up_lock', 'down_lock', 'open_sensor', 'remote_button',
      'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method', 'side_a_sensor',
      'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method', 'side_b_sensor',
      'inside_remote_button', 'deny_remote_button'
    ]
  }

  get defaultValues() {
    return {
      uuid: genUuid(),
      privilege: 1,
      state: 'NORMAL',
      mode: 'default',
      reader: '',
      button: '',
      lock: '',
      open_sensor: '',
      terra: '',
      remote_button: '',
      identification_method: 'card',
      floors: '',

      side_a_reader: '',
      side_a_terra: '',
      side_a_apb: false,
      side_a_identification_method: 'card',
      side_a_lock: '',
      side_a_open_sensor: '',
      side_a_remote_button: '',

      side_b_reader: '',
      side_b_terra: '',
      side_b_apb: false,
      side_b_identification_method: 'card',
      side_b_lock: '',
      side_b_open_sensor: '',
      side_b_remote_button: '',

      side_b_card_box_reader: '',
      side_b_card_box_lock: '',
      side_b_card_box_sensor: '',
      card_box_type: 'taking',

      access_confirmed_relay: '',
      busy_indication_relay: '',

      side_inner_reader: '',
      side_inner_open_sensor: '',
      side_inner_identification_method: 'card',

    }
  }
}

export default NewPoint
