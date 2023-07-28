import m from 'mithril'

export default class AccessPointState {
  constructor() {
    this.accessPoint = {}
  }

  oninit() {}

  view() {
    return m('monitoring', m('h1', 'Сосотяние точек прохода'))
  }
}
