'use strict'
import m from 'mithril'
import AbstractAccessPoint from './abstract-access-point'

export default class TurnstileWithCardBoxAccessPoint extends AbstractAccessPoint {
  constructor(vnode) {
    super(vnode)
  }

  oninit(vnode) {
    super.oninit(vnode)
    let split = this.point_.side_a_terra.split(':', 3)
    this.side_a_zone_ = split[0] || ''
    this.side_a_floor_ = split[1] || ''
    this.side_a_building_ = split[2] || ''

    split = this.point_.side_b_terra.split(':', 3)
    this.side_b_zone_ = split[0] || ''
    this.side_b_floor_ = split[1] || ''
    this.side_b_building_ = split[2] || ''
  }

  createInputs() {
    return m('', [
      this.createTypeInput(),
      this.createTextFieldsInputs(),
      m('.mt-1', this.createRemoteButtonSelect()),
      m('h6.card-title.mt-3', 'Сторона А'),
    ])
  }
}
