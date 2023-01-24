import m from 'mithril'
import AccessPoint from '../access-point'

export default class TurnstileAccessPoint extends AccessPoint {
  get type() { return 'turnstile' }
  //
  // static get defaultProperties() {
  //   return ['uuid', 'name', 'privilege', 'state', 'mode', 'type',
  //     'lock', 'open_sensor', 'remote_button',
  //     'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button',
  //     'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button'
  //   ]
  // }
  //
  // get point_devices() {
  //   return [
  //     'side_a_reader', 'side_a_lock', 'side_a_open_sensor', 'side_a_remote_button',
  //     'side_b_reader', 'side_b_lock', 'side_b_open_sensor', 'side_b_remote_button',
  //     'inside_remote_button'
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
