import m from 'mithril'

export default class DeviceState {
  constructor() {
    this.device = {}
  }

  oninit() {}

  view() {
    return m('monitoring', m('h1', 'Состояние оборудования'))
  }
}
