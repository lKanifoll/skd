import m from 'mithril'
import AccessPoint from '../access-point'

export default class DoubleAccessPoint extends AccessPoint {
  get type() { return 'double' }

  // static get defaultProperties() {
  //   return ['uuid', 'name', 'privilege', 'state', 'mode', 'type',
  //     'lock', 'open_sensor', 'remote_button',
  //     'side_a_reader', 'side_a_terra', 'side_a_apb', 'side_a_identification_method',
  //     'side_b_reader', 'side_b_terra', 'side_b_apb', 'side_b_identification_method']
  // }
  //
  // get type() { return 'double' }
  //
  // get point_devices() {
  //   return [
  //     'lock', 'open_sensor', 'remote_button',
  //     'side_a_reader',
  //     'side_b_reader',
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
