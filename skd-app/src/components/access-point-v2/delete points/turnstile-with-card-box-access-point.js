import m from 'mithril'
import AccessPoint from '../access-point'

export default class TurnstileWithCardBoxAccessPoint extends AccessPoint {
  get type() { return 'turnstile_with_card_box' }

  // static get defaultProperties() {
  //   return ['uuid', 'name', 'privilege', 'state', 'mode', 'type',
  //     'lock', 'open_sensor', 'remote_button',
  //     'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button',
  //     'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button',
  //     'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor', 'card_box_type'
  //   ]
  // }
  //
  // get point_devices() {
  //   return [
  //     'inside_remote_button',
  //     'side_a_reader', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button',
  //     'side_b_reader', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button',
  //     'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor'
  //   ]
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
