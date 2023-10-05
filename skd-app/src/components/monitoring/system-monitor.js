import m from 'mithril'

export default class SystemMonitor {
  constructor() {
    this.systemMonitor = {}
  }

  oninit() {}

  view() {
    return m('monitoring', m('h1', 'Системный монитор'))
  }
}
