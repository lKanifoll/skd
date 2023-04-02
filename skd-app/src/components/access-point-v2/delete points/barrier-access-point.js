import m from 'mithril'
import AccessPoint from '../access-point'

export default class BarrierAccessPoint extends AccessPoint {
  get type() { return 'barrier' }

  // static get defaultProperties() {
  //   return ['uuid', 'name', 'privilege', 'state', 'mode', 'type',
  //     'up_lock', 'down_lock', 'open_sensor', 'remote_button',
  //     'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method', 'side_a_sensor',
  //     'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method', 'side_b_sensor',
  //     'inside_remote_button', 'deny_remote_button'
  //   ]
  // }
  //
  // get type() { return 'barrier' }
  //
  // get point_devices() {
  //   return [
  //     'remote_button', 'inside_remote_button', 'deny_remote_button', 'up_lock', 'down_lock', 'open_sensor',
  //     'side_a_reader',
  //     'side_b_reader'
  //   ]
  // }

  // TODO проверить 'side_a_sensor', 'side_b_sensor', где онии используются в шлакбауме, их не удалось найти, но они есть по умолчанию в старой версии

  // get identification_methods() {
  //   return {
  //     card: 'по карте',
  //     card_and_pin: 'по карте и пин коду',
  //     card_or_pin: 'по карте или пин коду',
  //     lpr: 'по номеру',
  //     lpr_and_card: 'по номеру и карте',
  //     lpr_or_card: 'по номеру или карте',
  //     bio: 'по биометрии',
  //     multi_factor: 'многофакторная авторизация'
  //   }
  // }

  view() {
    return m('div', { class: 'access-point', id: `access-point:${this.point.uuid}` }, [
      this.html({ html: 'html_header' }),
      m('.access-point__body', [
        this.htmlRenderPointByAlgorithm(this.pointsAlgorithms[this.point.type][this.point.mode])
      ])
    ])
  }
}
